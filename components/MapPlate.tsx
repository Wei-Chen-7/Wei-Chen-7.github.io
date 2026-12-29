import Plate from "./Plate";
import PlateBox from "./PlateBox";

const POWERS = [2, 3, 4, 5];

/** Many maps on one sheet, one of them large, and a switch for the power. */
export default function MapPlate() {
  return <PlateBox powers={POWERS} first={<Plate power={POWERS[0]} />} />;
}
