import MoreWork from "@/components/MoreWork";
import PageHead from "@/components/PageHead";
import Section from "@/components/Section";
import StartsStrip from "@/components/StartsStrip";
import StickSpectra from "@/components/StickSpectra";
import TwoAnswers from "@/components/TwoAnswers";
import data from "@/lib/figure-data.json";
import { code, routes } from "@/lib/content";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  title: "Reading molecules at zero field",
  description:
    "Neural networks that read a zero-field NMR spectrum and return every answer that fits it, with the odds of each. What they get right, and where they fail.",
  path: routes.nmr,
});

export default function ZeroFieldNmr() {
  return (
    <>
      <PageHead
        title="Reading molecules at zero field"
        lede="Switch off the magnet and a small molecule’s NMR spectrum comes down to a few sharp lines. I train neural networks to read one such spectrum and give back every answer that fits it, with the odds of each."
        who="Follow-up to my summer in Dmitry Budker’s group, Helmholtz-Institut Mainz, June to September 2026"
        links={[{ label: "Code", href: code.nmr }]}
      >
        <figure>
          <StickSpectra />
          <figcaption className="caption">
            Simulated spectra of four molecules with one <span className="whole">carbon-13</span> each and no field at all. Every line comes from the
            pull between nuclei.
          </figcaption>
        </figure>
      </PageHead>

      <div className="reading">
        <Section id="zero-field" title="What zero field is">
          <p>
            An NMR machine is mostly a magnet. Its field makes every nucleus turn at its own rate, and the spectrum
            sorts the nuclei by that rate. Zero-field NMR leaves the magnet out. Inside a magnetic shield, what sets the
            tempo is the coupling between nuclei, passed along through the chemical bonds. Chemists call it{" "}
            <var>J</var> and measure it in hertz.
          </p>
          <p>
            So the lines sit at the couplings themselves. One proton on a <span className="whole">carbon-13</span> gives a line at <var>J</var>. Two
            move it to 3<var>J</var>/2, and three give a pair, at <var>J</var> and 2<var>J</var>. Bigger molecules give
            more: benzene has 136 lines above 1% of its strongest.
          </p>
          <p>
            In summer 2026 I helped set up experiments of this kind in Mainz and watched PhD students run the
            measurements, including <span className="whole">photo-CIDNP</span>, which uses light to line up the nuclear spins of biomolecules. This
            project came out of that summer.
          </p>
        </Section>

        <Section id="two-answers" title="Two answers, one spectrum">
          <p>
            No shield is perfect. A field of a nanotesla or so is left over and bends the spectrum a little, so its
            strength and direction have to be worked out along with the couplings. There is a catch. A field at an angle{" "}
            <var>θ</var> to the sensor and one at 180°&nbsp;−&nbsp;<var>θ</var> give exactly the same spectrum.
          </p>
          <figure className="tile pad">
            <TwoAnswers />
            <figcaption className="caption">
              One simulated spectrum of formic acid, read by both methods. The true angle is 55°. Move the first guess
              and the fit runs again, here in your browser.
            </figcaption>
          </figure>
          <p>
            A least-squares fit walks downhill from a first guess and stops in the first valley it finds. Start it at
            70° and it reports 54.4&nbsp;±&nbsp;2.0°. Start it at 110° and it reports 125.6&nbsp;±&nbsp;2.0°. Each error bar describes its
            own valley and says nothing about the other. The network returns both, at 51% and 49%.
          </p>
          <p>
            The two halves carry the same information, so in normal use I only let the angle run to 90°. I opened it up
            here to show what each method does when there really are two answers.
          </p>
        </Section>

        <Section id="method" title="How the network learns">
          <p>
            I simulate 150,000 spectra of formic acid with known couplings, fields and decay times, and train a network to run that
            backwards, from a spectrum to a cloud of values that could have produced it. Then every guess in the cloud
            is weighted by how well it explains the spectrum, which the simulator can compute exactly. With enough
            guesses the result is exact. The network only decides how quickly you get there.
          </p>
          <p>
            The test is the <span className="whole">Cramér-Rao</span> limit, the narrowest range the noise allows. I trained a network for each of
            four molecules: formic acid, formaldehyde, glycine and methanol. The last three networks learned from 60,000
            spectra each. On simulated spectra, all four come within 2.5% of that limit.
          </p>
          <figure className="table">
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Molecule</th>
                    <th scope="col">Spins</th>
                    <th scope="col">Network, mHz</th>
                    <th scope="col">Limit, mHz</th>
                  </tr>
                </thead>
                <tbody>
                  {data.nmr.library.map((r) => (
                    <tr key={r.molecule}>
                      <th scope="row">{r.molecule[0].toUpperCase() + r.molecule.slice(1)}</th>
                      <td>{r.spins}</td>
                      <td>{r.width.toFixed(2)}</td>
                      <td>{r.floor.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <figcaption className="caption">
              Width of the 95% range for the carbon to proton coupling. As a second opinion, nested sampling, a slower
              method with no network in it, gives {data.nmr.nested.toFixed(2)}&nbsp;mHz for formic acid.
            </figcaption>
          </figure>
        </Section>

        <Section id="missing" title="A number that is not there">
          <p>
            Methanol has a second coupling, between its protons. At zero field that one moves no line, so a spectrum
            says nothing about it. A least-squares fit does not know this and reports a value all the same. I fitted one
            methanol spectrum 60 times, from 60 first guesses.
          </p>
          <figure className="tile pad">
            <StartsStrip />
          </figure>
          <p>
            The fit&rsquo;s own error bar is no help. On a coupling allowed to run from −15 to 15&nbsp;Hz, it came out
            1.8&nbsp;million&nbsp;Hz wide. The network hands back the range it started with, which is the right thing to say when the
            data hold no answer.
          </p>
        </Section>

        <Section id="limits" title="When the simulator is wrong">
          <p>
            All of this assumes that the simulator is right. So I also gave the method three spectra it could never have
            made.
          </p>
          <figure className="table">
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">What was wrong</th>
                    <th scope="col">
                      Error in <var>J</var>
                    </th>
                    <th scope="col">Any warning?</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Two couplings the model takes as equal were each 2 Hz off</th>
                    <td>12.3 mHz, 9 times the reported range</td>
                    <td>No</td>
                  </tr>
                  <tr>
                    <th scope="row">The field drifted by 1 nT during the measurement</th>
                    <td>None</td>
                    <td>Yes, a visibly bad fit</td>
                  </tr>
                  <tr>
                    <th scope="row">The frequency axis was off by one part in 10,000</th>
                    <td>22.4 mHz, 10 times the reported range</td>
                    <td>No</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </figure>
          <p>
            No method can catch the last one from the spectrum. Multiply every coupling and the field by the same factor
            and every line moves by that factor,{" "}
            <span className="formula">
              <var>H</var>(<var>sJ</var>, <var>sB</var>) = <var>s</var>&#8201;<var>H</var>(<var>J</var>, <var>B</var>)
            </span>
            , so a stretched axis looks exactly like a slightly different molecule. The axis has to be checked against a line of known frequency.
          </p>
          <p>
            The checks catch an error that looks like nothing the model can make. They miss one that looks like a
            different molecule.
          </p>
        </Section>

        <Section id="measured" title="Against a measured spectrum">
          <p>
            One test so far uses real data. I took the benzene spectrum published by{" "}
            <a href="https://arxiv.org/abs/1702.04297" target="_blank" rel="noopener noreferrer">
              Wilzewski and colleagues
            </a>
            , put the couplings they report into my simulator, and fitted nothing. Once a single shift shared by all of
            them is taken out, the 13 strongest measured peaks scatter around my lines by 7&nbsp;mHz.
          </p>
          <p>Everything else on this page is simulated. The next step is to run it on measured spectra.</p>
        </Section>

        <MoreWork from={routes.nmr} />
      </div>
    </>
  );
}
