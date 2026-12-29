import DriftCanvas from "@/components/DriftCanvas";
import LineChart, { type Series } from "@/components/LineChart";
import MoreWork from "@/components/MoreWork";
import PageHead from "@/components/PageHead";
import Section from "@/components/Section";
import data from "@/lib/figure-data.json";
import { code, routes } from "@/lib/content";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  title: "Generating samples in one step",
  description:
    "Drifting models learn to make a sample in one network pass. A live version of the field they train on, and what changing its reach and its kernel does.",
  path: routes.drifting,
});

const { steps, anneal, taus, kernels } = data.drifting;
const line = (name: string, tone: Series["tone"], xs: number[], ys: number[], dash = false): Series => ({
  name,
  tone,
  dash,
  points: xs.map((x, i) => [x, ys[i]]),
});

export default function DriftingModels() {
  return (
    <>
      <PageHead
        title="Generating samples in one step"
        lede="Diffusion models run a network dozens or hundreds of times for each picture. Drifting models move that work into training, so one pass is enough. Below is the rule they learn from, live. Draw anything, and the points learn it as you go. Then change how they move."
        who="Polymath Jr. program, April to August 2026, with Ricardo Baptista, University of Toronto"
        links={[
          { label: "My notebook", href: code.drifting },
          { label: "The paper that introduced it", href: "https://arxiv.org/abs/2602.04770" },
        ]}
      >
        <DriftCanvas controls />
      </PageHead>

      <div className="reading">
        <Section id="field" title="The field">
          <p>
            Every glowing point does two things at each step. It moves towards the average of the data near it, and away
            from the average of the other glowing points near it.
          </p>
          <p className="display">
            <span className="formula">
              <var>V</var>(<var>x</var>) = <small>mean of the data near</small> <var>x</var>
            </span>{" "}
            <span className="formula">
              − <small>mean of the samples near</small> <var>x</var>
            </span>
          </p>
          <p>
            When the glowing cloud matches the data, the two averages agree, the pull and the push cancel, and everything
            stops. Leave out the push and the points pile up in the middle of the data. The push is what makes them
            spread out and cover it.
          </p>
          <p>
            To get a generator, you train a network to put its output where the field would have moved it. By the end of
            training the network has done all the moving in advance, and one pass turns noise into a sample. The method is
            due to{" "}
            <a href="https://arxiv.org/abs/2602.04770" target="_blank" rel="noopener noreferrer">
              Deng, Li, Li, Du and He
            </a>
            . The experiments below are mine.
          </p>
        </Section>

        <Section id="reach" title="Start wide, then narrow">
          <p>
            &ldquo;Near&rdquo; is set by a kernel with a reach <var>τ</var>, and that one number decides a lot. With a
            short reach, points far from the data feel almost nothing and get stuck. With a long one they arrive quickly
            and stay blurry. So I start at <var>τ</var>&nbsp;=&nbsp;3 and shrink it to 0.3 over the run, much as a diffusion model
            goes from a lot of noise to a little.
          </p>
          <figure className="tile pad">
            <LineChart
              title="Distance from the target, a spiral (energy distance, log scale)"
              x={{ label: "Step", from: 0, to: 160, ticks: [0, 40, 80, 120, 160] }}
              y={{ label: "Energy distance", from: 0.0015, to: 2, log: true, ticks: [0.01, 0.1, 1] }}
              digits={4}
              series={[
                line("*τ* = 0.3", "soft", steps, anneal["0.3"]),
                line("*τ* = 0.7", "mid", steps, anneal["0.7"]),
                line("*τ* = 1.5", "ink", steps, anneal["1.5"]),
                line("*τ* from 3 to 0.3", "hot", steps, anneal.annealed),
              ]}
              summary="Energy distance over 160 steps. A fixed reach of 0.3 stalls near 0.12. Fixed reaches of 0.7 and 1.5 fall fast and then hover near 0.004 and 0.008. The shrinking reach falls more slowly and ends lowest, near 0.003."
            />
            <figcaption className="caption">Each line is the mean of five runs from different random starts.</figcaption>
          </figure>
          <p>
            A fixed reach of 0.7 gets close sooner, then hovers. The shrinking one ends nearest: 0.0028 against 0.0043,
            averaged over the last 40 steps. It also spares you the search for the best fixed value.
          </p>
          <p>
            Even a wide start has its limits. From far away the field pulls the whole cloud the same way, so a small shape
            across a wide gap gets no points at all. In the figure above I help it out: when you add a line, its share of
            the points flies over first, and the field does the rest.
          </p>
        </Section>

        <Section id="kernels" title="Kernels that forgive">
          <p>
            The paper uses a Laplacian kernel, whose pull dies off exponentially with distance. Nothing in the argument
            requires that, so I raced four kernels on a ring of eight clusters, at seven different reaches.
          </p>
          <figure className="tile pad">
            <LineChart
              title="Distance from the target when the run ends (energy distance, log scale)"
              x={{ label: "Reach *τ* (log scale)", from: 0.05, to: 3.2, log: true, ticks: taus }}
              y={{ label: "Energy distance", from: 0.003, to: 0.3, log: true, ticks: [0.01, 0.1] }}
              digits={4}
              series={[
                line("Cauchy", "hot", taus, kernels.Cauchy),
                line("Inverse multiquadric", "hot", taus, kernels["inv-multiquadric"], true),
                line("Laplacian", "mid", taus, kernels.Laplacian),
                line("Gaussian", "mid", taus, kernels.Gaussian, true),
              ]}
              summary="Final energy distance against the reach of the kernel. The two kernels with long tails, Cauchy and inverse multiquadric, stay between 0.005 and 0.04 at every reach. The Laplacian and Gaussian start above 0.1 at short reach and only catch up at long reach."
            />
            <figcaption className="caption">
              Orange kernels fade slowly with distance, grey ones quickly. Lower is better.
            </figcaption>
          </figure>
          <p>
            With a short reach the two that die off quickly stall. The Cauchy kernel ends within 0.02 of the target
            whatever reach you give it. Pick a good reach and the Laplacian and Gaussian catch up, so a slow fade buys
            you insurance against a bad guess.
          </p>
        </Section>

        <Section id="routes" title="Same end, different road">
          <p>
            The field cancels when the two clouds match because swapping them flips its sign. That does not single out
            one field. I built another with the same property, the gradient of an MMD witness function. It drives the
            points to the same target, but its pull fades with distance and it needs steps eight times as long. The
            symmetry fixes where the points end up, and leaves the way there open.
          </p>
        </Section>

        <Section id="program" title="In the program">
          <p>
            With Dr. Baptista I implemented the method on image data such as LSUN and checked it against cases where the
            right map is known. We studied what the model learns for a Gaussian target, and how the method connects to
            measure transport and Bayesian inference.
          </p>
          <p>
            The notebook was my entry for the alphaXiv × marimo competition. It runs everything on this page without a
            GPU, and ends by training a network that writes digits in one pass.
          </p>
        </Section>

        <MoreWork from={routes.drifting} />
      </div>
    </>
  );
}
