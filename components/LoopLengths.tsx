import LineChart from "./LineChart";
import data from "@/lib/figure-data.json";

const { rows, primes } = data.loops;

/** How long the loops of squaring are, from primes of 4 digits to 31. */
export default function LoopLengths() {
  return (
    <figure className="tile pad">
      <LineChart
        title="Length of a typical loop, as a power of *p*"
        x={{ label: "Size of the prime *p*", from: 2, to: 31, ticks: [3, 6, 9, 12, 15, 18, 21, 24, 27, 30], powers: true }}
        y={{ label: "Power of *p*", from: 0.3, to: 1.08, ticks: [0.4, 0.6, 0.8, 1] }}
        digits={2}
        marks={[
          { at: 1, label: "as long as *p* itself" },
          { at: 0.5, label: "a rule with no structure, about √*p*" },
        ]}
        series={[
          {
            name: "Power of *p*",
            tone: "hot",
            points: rows.map((r) => [r.exp, r.mean]),
            spread: rows.map((r) => r.sd),
          },
        ]}
        summary="For x squared modulo a prime p, the typical loop length is p to the power 0.56 at a thousand, rising to p to the power 0.88 at ten to the thirty. A rule with no structure would stay near one half."
      />
      <figcaption className="caption">
        Squaring mod <var>p</var>. Each dot averages {primes} random primes and, for each prime, every start. The band is
        one standard deviation.
      </figcaption>
    </figure>
  );
}
