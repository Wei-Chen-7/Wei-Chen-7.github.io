"""Trains the small network that tells order from disorder in the Ising model.

    pip install numpy
    python scripts/ising-net.py <folder that holds a clone of ml-ising-phases>

This is the CNN of ml-ising-phases (ising/cnn.py) with the same data, layers,
start values, loss and optimiser, but with the gradients written out in NumPy,
so that it runs without PyTorch. The weights go to lib/sims/ising-net.json,
where lib/sims/ising.ts reads them. It takes about a minute.
"""

import importlib.util
import json
import sys
import time
import types
from pathlib import Path

import numpy as np

root = Path(sys.argv[1]).resolve() / "ml-ising-phases" / "ising"
OUT = Path(__file__).resolve().parents[1] / "lib" / "sims" / "ising-net.json"
SIDE, PER_TEMPERATURE, EPOCHS, RATE, BATCH = 24, 120, 40, 1e-3, 64
TEMPERATURES = np.linspace(1.0, 3.5, 26)
CRITICAL = 2 / np.log(1 + np.sqrt(2))


def load(name):
    """A module of the package, without the package's __init__, which wants PyTorch."""
    spec = importlib.util.spec_from_file_location(f"ising.{name}", root / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[f"ising.{name}"] = module
    spec.loader.exec_module(module)
    return module


package = types.ModuleType("ising")
package.__path__ = [str(root)]
sys.modules["ising"] = package
load("montecarlo")
clock = time.time()
spins, _, temperature = load("dataset").make_dataset(L=SIDE, temperatures=TEMPERATURES, n_per_temp=PER_TEMPERATURE, seed=0)
spins = spins.astype(np.float32).reshape(-1, 1, SIDE, SIDE)

# It learns far from the transition only, and has to find the transition by itself.
train = (temperature < 1.7) | (temperature > 2.9)
x, y = spins[train], (temperature[train] > 2.9).astype(int)
print(f"{len(y)} samples to train on, {time.time() - clock:.0f} s")

rng = np.random.default_rng(0)


def start(shape, inputs):
    """PyTorch's default: uniform within 1 / sqrt(inputs), for weights and biases."""
    bound = 1 / np.sqrt(inputs)
    return rng.uniform(-bound, bound, shape).astype(np.float32)


P = dict(w1=start((8, 1, 9), 9), b1=start(8, 9), w2=start((8, 8, 9), 72), b2=start(8, 72),
         w3=start((32, 8), 8), b3=start(32, 8), w4=start((2, 32), 32), b4=start(2, 32))
NEAR = [(dy, dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1)]


def around(a):
    """What a 3 by 3 filter sees at every site, wrapped round the edges: (N, C, L, L) to (N, L, L, 9 C)."""
    seen = np.stack([np.roll(a, (-dy, -dx), (2, 3)) for dy, dx in NEAR], -1)
    return seen.transpose(0, 2, 3, 1, 4).reshape(len(a), SIDE, SIDE, -1)


def forward(a):
    a1 = around(a)
    z1 = a1 @ P["w1"].reshape(8, -1).T + P["b1"]
    a2 = around(np.maximum(z1, 0).transpose(0, 3, 1, 2))
    z2 = a2 @ P["w2"].reshape(8, -1).T + P["b2"]
    mean = np.maximum(z2, 0).mean((1, 2))
    z3 = mean @ P["w3"].T + P["b3"]
    h3 = np.maximum(z3, 0)
    return h3 @ P["w4"].T + P["b4"], (a1, z1, a2, z2, mean, z3, h3)


def chances(z):
    e = np.exp(z - z.max(1, keepdims=True))
    return e / e.sum(1, keepdims=True)


def gradients(a, wanted):
    z4, (a1, z1, a2, z2, mean, z3, h3) = forward(a)
    n = len(wanted)
    g4 = chances(z4)
    loss = -np.log(g4[np.arange(n), wanted] + 1e-12).sum()
    g4[np.arange(n), wanted] -= 1
    g4 /= n
    G = dict(w4=g4.T @ h3, b4=g4.sum(0))
    g3 = (g4 @ P["w4"]) * (z3 > 0)
    G.update(w3=g3.T @ mean, b3=g3.sum(0))
    g2 = ((g3 @ P["w3"])[:, None, None, :] / SIDE**2) * (z2 > 0)
    G.update(w2=(g2.reshape(-1, 8).T @ a2.reshape(-1, 72)).reshape(8, 8, 9), b2=g2.sum((0, 1, 2)))
    back = (g2 @ P["w2"].reshape(8, -1)).reshape(n, SIDE, SIDE, 8, 9)
    g1 = sum(np.roll(back[..., i], step, (1, 2)) for i, step in enumerate(NEAR)) * (z1 > 0)
    G.update(w1=(g1.reshape(-1, 8).T @ a1.reshape(-1, 9)).reshape(8, 1, 9), b1=g1.sum((0, 1, 2)))
    return G, loss


# Adam, with PyTorch's settings.
first = {k: np.zeros_like(v) for k, v in P.items()}
second = {k: np.zeros_like(v) for k, v in P.items()}
shuffle = np.random.default_rng(0)
step = 0
for epoch in range(EPOCHS):
    order, total = shuffle.permutation(len(y)), 0
    for i in range(0, len(y), BATCH):
        batch = order[i : i + BATCH]
        G, loss = gradients(x[batch], y[batch])
        total += loss
        step += 1
        for k in P:
            g = G[k].astype(np.float32)
            first[k] = 0.9 * first[k] + 0.1 * g
            second[k] = 0.999 * second[k] + 0.001 * g * g
            P[k] -= RATE * (first[k] / (1 - 0.9**step)) / (np.sqrt(second[k] / (1 - 0.999**step)) + 1e-8)

hot = np.concatenate([chances(forward(spins[i : i + 400])[0])[:, 1] for i in range(0, len(spins), 400)])
mean = np.array([hot[temperature == t].mean() for t in TEMPERATURES])
i = int(np.argmax(mean > 0.5))
crossing = np.interp(0.5, mean[i - 1 : i + 1], TEMPERATURES[i - 1 : i + 1])
print(f"loss {total / len(y):.5f}, right on {np.mean((hot[train] > 0.5) == y):.1%} of what it learned from")
print(f"half and half at T = {crossing:.3f}, {abs(crossing / CRITICAL - 1):.1%} from the exact {CRITICAL:.3f}")

rows = dict(w1=P["w1"][:, 0], b1=P["b1"], w2=P["w2"].reshape(8, -1), b2=P["b2"], w3=P["w3"], b3=P["b3"], w4=P["w4"], b4=P["b4"])
OUT.write_text(json.dumps({k: np.round(v.astype(float), 4).tolist() for k, v in rows.items()}, separators=(",", ":")), encoding="utf8")
print(f"{OUT.name}: {OUT.stat().st_size / 1024:.1f} KB, {time.time() - clock:.0f} s")
