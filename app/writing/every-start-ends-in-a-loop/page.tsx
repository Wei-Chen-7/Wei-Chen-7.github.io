import FollowMap from "@/components/FollowMap";
import { MapsTo } from "@/components/Glyphs";
import LogLabels from "@/components/LogLabels";
import LoopLengths from "@/components/LoopLengths";
import MapExplorer from "@/components/MapExplorer";
import MoreWork from "@/components/MoreWork";
import PageHead from "@/components/PageHead";
import Section from "@/components/Section";
import TextLink from "@/components/TextLink";
import { TurnMultiplier, TurnPrime } from "@/components/UnitsExplorer";
import { code, routes } from "@/lib/content";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  title: "Every start ends in a loop",
  description:
    "Square a number, keep the remainder, repeat. An interactive essay on why you always end up in a loop, what grows on the loops, and how one of them breaks codes.",
  path: routes.essay,
});

/* Every number quoted here is recomputed by scripts/check-math.mts. */
export default function Essay() {
  return (
    <>
      <PageHead
        title="Every start ends in a loop"
        lede="Pick a number, square it, keep the remainder, repeat. Wherever you begin, you end up going in circles. This is about why, about the trees that grow on those circles, and about a quantum computer that needs to know how long one of them is."
        who="An introduction to my paper on power maps, for anyone who can do long division"
      >
        <MapExplorer essayLink={false} />
      </PageHead>

      <div className="reading">
        <Section id="rule" title="You have been here before">
          <p>
            Start with 3. Its square is 9, and the square of that is 81. The next square is 6561, so divide by 89 and
            keep only the remainder, 64. Carry on the same way: 2, 4, 16, 78, 32, 45, 67, 39, 8, and then 64 again. You
            have been here before.
          </p>
          <p>
            That had to happen. There are only 89 remainders, so within 89 steps one of them must come up a second time.
            And the rule has no memory. Back at 64, it can only do what it did last time, and then again the time after
            that.
          </p>
          <p>
            The drawing at the top holds all 89 numbers, each with an arrow to its square. 3 takes three steps to reach
            the glowing loop and then circles it for good. Change the formula, or pick another start. You will not find
            one that escapes.
          </p>
        </Section>

        <Section id="logarithms" title="Squaring is doubling">
          <p>
            The drawing looks like something you can only get by working out every arrow. There is a better way in. For
            any prime there is a number whose powers run through every remainder except 0. For 41, one such number is 6.
            The list 1, 6, 36, 11, 25, 27 and so on visits all 40 of them before it comes back to 1.
          </p>
          <p>
            So every number <var>x</var> has a place <var>v</var> in that list, where <var>x</var> is 6 to the power{" "}
            <var>v</var>. That place is its logarithm. Square a power of 6 and the exponent doubles, so squaring{" "}
            <var>x</var> doubles <var>v</var>. The list repeats after 40 places, so you double mod 40.
          </p>
          <figure className="tile pad">
            <LogLabels />
          </figure>
          <p>
            That is the whole trick. A power map looks wild on the numbers, and on their logarithms it is a straight
            line: <span className="formula"><var>x</var> <MapsTo /> <var>kx</var><sup><var>n</var></sup></span> becomes{" "}
            <span className="formula"><var>v</var> <MapsTo /> <var>nv</var> + <var>c</var></span>, where <var>c</var> is
            the logarithm of <var>k</var>.
          </p>
        </Section>

        <Section id="split" title="Where the trees come from">
          <p>
            Go back to squares mod 89. The logarithms live mod 88, and 88&nbsp;=&nbsp;8&nbsp;×&nbsp;11. A number mod 88 is the same thing as
            a pair, one part mod 8 and one part mod 11, so look at the two parts separately.
          </p>
          <p>
            Mod 11, doubling can be undone: multiply by 6. Two different numbers never land on the same one, so all this
            part can do is go round in loops. Mod 8, doubling cannot be undone. Do it three times and you have a multiple
            of 8, which is 0, wherever you began. This part drains away in three steps.
          </p>
          <p>
            So the 11 makes the loops and the 8 makes the trees. There are 11 numbers on loops, and each carries the same
            tree of 7 more, three levels deep. That accounts for all 88 numbers. The last one, 0, maps to itself and
            stands apart.
          </p>
          <figure className="tile pad">
            <TurnPrime />
          </figure>
          <p>
            Turn the prime and watch the split. At 17, the 16 is all twos, so there is a single tree and every start ends
            at 1. At 83, half of the numbers are on loops, the most that squaring ever allows. Then switch to cubes. If 3
            does not divide <var>p</var>&nbsp;−&nbsp;1, cubing can be undone everywhere and there are no trees at all.
          </p>
        </Section>

        <Section id="multiplier" title="What the multiplier does">
          <p>
            Put a multiplier in front, and in logarithms it adds a constant:{" "}
            <span className="formula">
              <var>v</var> <MapsTo /> <var>nv</var> + <var>c</var>
            </span>
            . Now ask when two starts merge. After one step their difference has
            been multiplied by <var>n</var>, after two steps by <var>n</var> twice, and the constant has cancelled every
            time. So <var>k</var> has no say in who merges with whom, and it cannot change the trees.
          </p>
          <p>It can change the loops, and it does.</p>
          <figure className="tile pad">
            <TurnMultiplier />
          </figure>
          <p>
            With <var>x</var>
            <sup>5</sup>&nbsp;mod&nbsp;41 you get four fixed points and two loops of 2. Double it and you get two loops of 4. Triple
            it and there is one loop of 8. Which numbers are on the loops may change, but there are always 8 of them, and
            each always carries the same tree. The paper proves this for every modulus, prime or not, when{" "}
            <var>k</var> and the numbers you start from share no factor with it.
          </p>
        </Section>

        <Section id="composite" title="When the modulus is not prime">
          <p>
            A prime has one number that stands apart, 0. Other moduli have more: every number that shares a factor with{" "}
            <var>m</var>. Take 2<var>x</var>
            <sup>2</sup>&nbsp;mod&nbsp;27. The numbers that are not multiples of 3 behave as before, with 9 of the 18 on loops. A
            multiple of 3 picks up more threes at every step until 27 divides it. Start at 3 and you go to 18, then to 0,
            and stay.
          </p>
          <figure className="tile pad">
            <FollowMap
              k={2}
              n={2}
              m={27}
              start={3}
              wide={[904, 420]}
              narrow={[300, 400]}
              maxScale={1.6}
              before={
                <>
                  2<var>x</var>
                  <sup>2</sup> mod 27, with the path from{" "}
                </>
              }
              after=" picked out in orange."
            />
          </figure>
          <p>
            If <var>m</var> has several primes in it, each prime power runs its own copy of all this, and the loops
            combine. A loop of 4 for one and a loop of 6 for the other make loops of 12, their least common multiple.
          </p>
        </Section>

        <Section id="shor" title="The loop that breaks codes">
          <p>
            Set <var>n</var>&nbsp;=&nbsp;1, so the rule is just multiplication by <var>k</var>. If <var>k</var> and <var>m</var>{" "}
            share no factor there are no trees, and the loop through 1 is the list of powers of <var>k</var>. How long it
            is turns out to give away the factors of <var>m</var>.
          </p>
          <figure className="tile pad">
            <FollowMap
              k={7}
              n={1}
              m={15}
              start={1}
              inRows
              wide={[904, 240]}
              narrow={[300, 290]}
              maxScale={1.8}
              before={
                <>
                  7<var>x</var> mod 15. The loop through{" "}
                </>
              }
              after=" is picked out in orange."
            />
          </figure>
          <p>
            Multiply by 7 mod 15 and 1 goes to 7, 4, 13 and back to 1, a loop of 4. Halfway round is 4. One less is 3 and
            one more is 5, and 15&nbsp;=&nbsp;3&nbsp;×&nbsp;5. In general you take the greatest common divisor of <var>m</var> with each of
            those two numbers. It does not work for every <var>k</var>, but it works often enough that a few tries will
            do.
          </p>
          <p>
            For the numbers used in cryptography the loop has a length hundreds of digits long, so nobody is going to walk
            it. Shor&rsquo;s algorithm finds the length without walking. A quantum computer holds many steps at once in
            superposition, and the length shows up in the way they interfere.
          </p>
          <p>
            <TextLink href={code.quantum}>My small version, for 15 and 21</TextLink>
          </p>
        </Section>

        <Section id="length" title="How long is your loop?">
          <p>
            Back to squares. Take a large prime and a random start, and square until you are on a loop. If the rule had no
            structure, the loop would have about √<var>p</var> numbers on it. Squaring has structure, and its loops are
            far longer.
          </p>
          <LoopLengths />
          <p>
            None of this comes from following arrows. Near 10<sup>30</sup> a typical loop has more than 10
            <sup>26</sup> numbers on it, and at a billion steps a second one lap would take around nine billion years. The
            formulas need only the factors of <var>p</var>&nbsp;−&nbsp;1.
          </p>
          <p>
            It also explains a habit of people who factor numbers. Pollard&rsquo;s rho method needs short loops, so it
            steps with <var>x</var>
            <sup>2</sup> + 1 and stays away from plain <var>x</var>
            <sup>2</sup>.
          </p>
        </Section>

        <Section id="further" title="Going further">
          <p>
            The paper has the full story: loop lengths and how many there are of each, the trees level by level, the
            fixed points, and how long any start takes to reach its loop. The code checks each statement against direct
            iteration.
          </p>
          <p className="links">
            <TextLink href={routes.powerMaps}>What the paper gives</TextLink>
            <TextLink href={code.powerMaps}>Code</TextLink>
          </p>
        </Section>

        <MoreWork from={routes.powerMaps} />
      </div>
    </>
  );
}
