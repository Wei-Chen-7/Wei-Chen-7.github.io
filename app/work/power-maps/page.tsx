import Link from "next/link";
import { MapsTo } from "@/components/Glyphs";
import LoopLengths from "@/components/LoopLengths";
import MapExplorer from "@/components/MapExplorer";
import MoreWork from "@/components/MoreWork";
import PageHead from "@/components/PageHead";
import SameTrees from "@/components/SameTrees";
import Section from "@/components/Section";
import { code, routes } from "@/lib/content";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  title: "Loops and trees of a power map",
  description:
    "The map x to kxⁿ mod m sends every number into a loop. My paper finds the loops and the trees that feed them from k, n and m alone.",
  path: routes.powerMaps,
});

export default function PowerMaps() {
  return (
    <>
      <PageHead
        title="Loops and trees of a power map"
        lede={
          <>
            Raise a number to a power, multiply, divide by <var>m</var> and keep the remainder. Do that to every number
            at once and you get a drawing of loops with trees growing out of them. My paper works the drawing out from{" "}
            <var>k</var>, <var>n</var> and <var>m</var> alone.
          </>
        }
        who="Number theory, under review at INTEGERS"
        links={[
          { label: "The essay", href: routes.essay },
          { label: "Code", href: code.powerMaps },
        ]}
      >
        <MapExplorer initial={{ k: 2, n: 2, m: 27, x: 3 }} essayLink={false} />
      </PageHead>

      <div className="reading">
        <Section id="results" title="What the paper gives">
          <ul className="points">
            <li>
              <strong>Loops.</strong> How long each one is, and how many there are of each length.
            </li>
            <li>
              <strong>Trees.</strong> How deep they grow and how many numbers sit on each level.
            </li>
            <li>
              <strong>Fixed points.</strong> Which numbers map to themselves, and when there are none.
            </li>
            <li>
              <strong>Arrivals.</strong> How many numbers map to a given one.
            </li>
            <li>
              <strong>Time to the loop.</strong> How many steps a start takes before it starts to repeat.
            </li>
          </ul>
          <p>
            All of it comes from formulas, so it works just as well when <var>m</var> is far too large to draw.
          </p>
        </Section>

        <Section id="same-trees" title="Same trees, different loops">
          <p>
            Take the numbers that share no factor with <var>m</var>, and pick the multiplier <var>k</var> from among them.
            Every one that sits on a loop carries the same tree, and that tree depends on <var>n</var> and <var>m</var>{" "}
            but not on <var>k</var>. The multiplier can only regroup the loops.
          </p>
          <figure className="tile pad">
            <SameTrees />
            <figcaption className="caption">The numbers 1 to 40 under three maps mod&nbsp;41, all drawn at the same scale.</figcaption>
          </figure>
          <p>
            The reason is short once you take logarithms. In them the map becomes{" "}
            <span className="formula">
              <var>v</var> <MapsTo /> <var>nv</var> + <var>c</var>
            </span>
            , and <var>k</var> only enters through the constant <var>c</var>. Whether two starts ever merge depends on
            their difference, where <var>c</var> cancels. The <Link href={routes.essay}>essay</Link> goes through it step
            by step.
          </p>
        </Section>

        <Section id="long-loops" title="How long the loops are">
          <p>
            The formulas also reach primes where nobody could follow the arrows. For squaring, they show loops far longer
            than chance would give, and the gap widens as the primes grow.
          </p>
          <LoopLengths />
        </Section>

        <Section id="checked" title="Checked by machine">
          <p>
            Every numbered statement and every worked example in the paper is tested against direct iteration of the map,
            and the same code writes the paper&rsquo;s tables and figures.
          </p>
        </Section>

        <MoreWork from={routes.powerMaps} />
      </div>
    </>
  );
}
