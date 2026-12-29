import type { Metadata } from "next";
import MapPicture from "@/components/MapPicture";
import TextLink from "@/components/TextLink";
import { routes } from "@/lib/content";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="stage">
      <div className="wrap lost">
        <div>
          <h1>There is nothing at this address</h1>
          <p className="lede">
            The link may be old, or mistyped. The picture is squaring mod 17, where every start ends at the same number.
          </p>
          <p className="links">
            <TextLink href="/">Home</TextLink>
            <TextLink href={routes.essay}>Why that happens</TextLink>
          </p>
        </div>
        <MapPicture k={1} n={2} m={17} unitsOnly width={520} height={460} />
      </div>
    </div>
  );
}
