import MapPicture from "./MapPicture";

const WIDTH = 300;
const SCALE = 0.8; // the largest at which all three fit that width
/** Heights in the units of the drawing, so that all three come out at one scale. */
const ROWS = [
  { k: 1, loops: "Two loops of 2, four fixed points", height: 292 },
  { k: 2, loops: "Two loops of 4", height: 150 },
  { k: 3, loops: "One loop of 8", height: 272 },
];

/** Three multipliers, one scale: the trees never change, only the loops do. */
export default function SameTrees() {
  return (
    <div className="same-trees">
      <div className="same-trees-rows">
        {ROWS.map(({ k, loops, height }) => (
          <div key={k} className="same-trees-row">
            <p>
              <span className="formula">
                {k === 1 ? "" : <b>{k}</b>}
                <var>x</var>
                <sup>5</sup>
              </span>
              <span className="note">{loops}</span>
            </p>
            <MapPicture k={k} n={5} m={41} unitsOnly inRows width={WIDTH} height={height} maxScale={SCALE} />
          </div>
        ))}
      </div>
    </div>
  );
}
