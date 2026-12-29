"""Numbers behind the charts on the site, written to lib/figure-data.json.

    pip install numpy scipy matplotlib
    python scripts/figure-data.py <folder that holds clones of the project repositories>

Nothing is typed in by hand: the NMR numbers come from the result files of
ZULF-Lab, the drifting curves from running the notebook's own functions, and the
loop lengths from the paper's generated table. It also writes scripts/fixtures/,
with which `npm run check:math` holds the browser's drifting field and
least-squares fit against the Python they were ported from.
"""

import json
import re
import sys
import textwrap
from pathlib import Path

import numpy as np

root = Path(sys.argv[1]).resolve()
SITE = Path(__file__).resolve().parents[1]


def sig(v, n=4):
    """Round to n significant figures, so the file stays small and honest."""
    return float(f"{float(v):.{n}g}")


# ---------------------------------------------------------------- NMR
def nmr():
    lab = root / "ZULF-Lab"
    res = json.loads((lab / "results.json").read_text())
    d = np.load(lab / "local_baseline_bimodal.npz")
    names = list(d["param_names"])
    theta = d["samples"][:, names.index("B_theta_deg")].astype(float)
    w = d["weights"] / d["weights"].sum()

    # Weighted kernel density. The modes are 1 degree wide, so a bandwidth of
    # 0.35 keeps their true width (it adds 6% to the standard deviation).
    bw = 0.35
    grid = np.arange(30, 150.01, 0.5)
    fine = np.exp(-0.5 * ((grid[:, None] - theta[None, :]) / bw) ** 2)
    density = fine @ w / (bw * np.sqrt(2 * np.pi))

    def mode(mask):
        x, v = theta[mask], w[mask] / w[mask].sum()
        order = np.argsort(x)
        cdf = np.cumsum(v[order])
        lo, hi = (x[order][np.searchsorted(cdf, q)] for q in (0.025, 0.975))
        mean = float((x * v).sum())
        sd = float(np.sqrt(((x - mean) ** 2 * v).sum()))
        return dict(mean=round(mean, 2), sd=round(sd, 2), lo=round(float(lo), 1),
                    hi=round(float(hi), 1), mass=round(float(w[mask].sum()), 3))

    sys.path.insert(0, str(lab))
    import zulf_forward as zf

    # Line positions and strengths of four molecules, after a sudden field drop.
    spectra = []
    for key, label in (("formic_acid", "formic acid"), ("formaldehyde", "formaldehyde"),
                       ("methanol", "methanol"), ("benzene_13c1", "benzene")):
        freqs, amps = zf.line_list(zf.build_system(key))
        a = np.abs(amps)
        keep = a > 0.01 * a.max()
        spectra.append(dict(molecule=label, lines=[[round(float(f), 2), sig(x / a.max(), 3)]
                                                   for f, x in zip(freqs[keep], a[keep])]))

    m = np.load(lab / "local_baseline_methanol.npz")
    mn = list(m["param_names"])
    fitted = m["multistart_theta"]
    methanol = dict(
        J_CH=[round(float(v), 4) for v in np.sort(fitted[:, mn.index("J_CH")])],
        J_HH=[round(float(v), 2) for v in np.sort(fitted[:, mn.index("J_HH")])],
        truth=dict(J_CH=float(m["theta_true"][mn.index("J_CH")]),
                   J_HH=float(m["theta_true"][mn.index("J_HH")])))

    library = [dict(molecule=v["label"], spins=v["n_spins"], width=round(v["width_mHz"], 3),
                    floor=round(v["floor_mHz"], 3), flat=v["flat"])
               for v in res["library"].values()]
    return dict(
        posterior=dict(from_=30, step=0.5, density=[sig(v, 3) for v in density],
                       truth=float(d["theta_true"][names.index("B_theta_deg")]),
                       modes=[mode(theta < 90), mode(theta >= 90)]),
        spectra=spectra, methanol=methanol,
        library=sorted(library, key=lambda r: r["spins"]),
        nested=round(res["nested"]["J_width_mHz"], 3))


# ---------------------------------------------------------------- drifting
def drifting():
    src = (root / "Molab-competition" / "drifting_playground.py").read_text(encoding="utf8")

    def cell(first, last):
        a = src.index(first)
        a = src.rindex("\n", 0, a) + 1
        return textwrap.dedent(src[a:src.index(last, a)])

    ns = {"np": np}
    exec(cell("    def make_data(", "    return (make_data,)"), ns)
    exec(cell("    KERNELS = {", "    return KERNELS, drifting_field"), ns)
    exec(cell("    def drift_run(", "    return (drift_run,)"), ns)
    run = ns["drift_run"]
    kernels = list(ns["KERNELS"])

    iters = 160
    schedule = 3.0 * (0.3 / 3.0) ** (np.arange(iters) / (iters - 1))
    anneal = {}
    for label, tau in (("0.3", 0.3), ("0.7", 0.7), ("1.5", 1.5), ("annealed", schedule)):
        runs = [run("spiral", tau, iters=iters, seed=s) for s in range(5)]
        anneal[label] = [sig(v) for v in np.mean([r[1] for r in runs], axis=0)]
    steps = [int(v) for v in runs[0][0]]

    taus = [0.05, 0.1, 0.2, 0.4, 0.8, 1.6, 3.2]
    race = {k: [sig(np.mean([run("8 Gaussians", t, kernel=k, seed=s)[1][-1] for s in range(5)]))
                for t in taus] for k in kernels}

    # A small case for checking the browser's version of the field against this one.
    rng = np.random.default_rng(1)
    x, y = rng.normal(size=(5, 2)).round(3), rng.normal(size=(7, 2)).round(3)
    fixture = dict(x=x.tolist(), y=y.tolist(), tau=0.7,
                   field={k: ns["drifting_field"](x, y, x, 0.7, kernel=k).round(9).tolist()
                          for k in kernels})
    return dict(steps=steps, anneal=anneal, taus=taus, kernels=race), fixture


# ---------------------------------------------------------------- loop lengths
def loops():
    rows = json.loads((root / "Map-kx-Modulo-m" / "generated" / "numbers.json").read_text())
    return dict(primes=rows["primes_per_window"],
                rows=[dict(exp=r["exp"], mean=round(r["mean"], 3), sd=round(r["sd"], 3))
                      for r in rows["drift"]])


# ---------------------------------------------------------------- the least-squares fit
def fits():
    """The model at a few points, and what the fit finds from 17 first guesses of the angle."""
    import local_baseline as lb
    import zulf_infer as zi

    d = np.load(root / "ZULF-Lab" / "local_baseline_bimodal.npz")
    angle = list(d["param_names"]).index("B_theta_deg")
    prob = zi.InferenceProblem(seed=0)
    prob.high = prob.high.copy()
    prob.high[angle] = 180.0  # both answers are allowed

    points = np.random.default_rng(3).uniform(prob.low, prob.high, (12, 4))
    points = np.vstack([points, d["theta_true"], [222.1, 0.9, 90, 12], [222.5, 1.2, 0, 20], [221.9, 0, 50, 8]])
    rows = []
    for start in [31, 40, 50, 60, 70, 80, 85, 89, 90, 91, 95, 100, 110, 120, 130, 140, 149]:
        guess = 0.5 * (prob.low + prob.high)
        guess[angle] = start
        fit = lb.local_fit(prob, d["x_obs"], guess)
        sigma = lb.curvature_errors(prob, d["x_obs"], fit["theta"])[0]
        rows.append(dict(start=start, numbers=[sig(v, 8) for v in fit["theta"]], misfit=round(fit["nll"], 6),
                         sigma=[sig(v, 6) for v in sigma]))
    return dict(points=points.tolist(),
                misfit=[-float(prob.log_likelihood(d["x_obs"], p)[0]) for p in points], fits=rows)


def write(path, what):
    path.write_text(json.dumps(what, separators=(",", ":")) + "\n", encoding="utf8", newline="\n")
    print(f"{path.relative_to(SITE)}: {path.stat().st_size / 1024:.1f} KB")


drift, field = drifting()
data = dict(nmr=nmr(), drifting=drift, loops=loops())
data["nmr"]["posterior"]["from"] = data["nmr"]["posterior"].pop("from_")
write(SITE / "lib" / "figure-data.json", data)
write(SITE / "scripts" / "fixtures" / "drifting.json", field)
write(SITE / "scripts" / "fixtures" / "fit.json", fits())

n = data["nmr"]
print("modes", n["posterior"]["modes"])
print("library", n["library"], "nested", n["nested"])
for s in n["spectra"]:
    print(s["molecule"], len(s["lines"]), s["lines"][:6])
print("J_HH spread", n["methanol"]["J_HH"][0], n["methanol"]["J_HH"][-1], "J_CH", n["methanol"]["J_CH"][0], n["methanol"]["J_CH"][-1])
a = drift["anneal"]
print("anneal final", {k: v[-1] for k, v in a.items()}, "factor", min(a[k][-1] for k in ("0.3", "0.7", "1.5")) / a["annealed"][-1])
print("kernels", drift["taus"], drift["kernels"])
print("loops", data["loops"])
