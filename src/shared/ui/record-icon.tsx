import Svg, { Path } from "react-native-svg";
import { useUniwind } from "uniwind";

import { recordInk } from "@/shared/theme/app-theme";
import { RecordGlyph, type RecordGlyphName } from "@/shared/ui/record-glyph";

import {
  brandMonoTree,
  getBrandIcon,
} from "@/shared/icons/brand-icon-registry";
import { ICONS } from "@/shared/icons/icon-options";
import { BrandSvg } from "@/shared/ui/brand-svg";

const curatedIconNames = new Set<string>(
  ICONS.filter((icon) => !icon.name.startsWith("material:")).map(
    (icon) => icon.name,
  ),
);

export type IconSelection = {
  name: string;
  pathData: string | null;
};

type RecordIconProps = {
  color: string;
  name: string;
  pathData?: string | null;
  size: number;
};

export function RecordIcon({
  color: recordColor,
  name,
  pathData,
  size,
}: RecordIconProps) {
  const { theme } = useUniwind();
  const color = recordInk(recordColor, theme === "dark");
  // Brand logos render as one ink in the app, tinted like every other icon.
  const brand = getBrandIcon(name);
  if (brand)
    return <BrandSvg color={color} size={size} tree={brandMonoTree(brand)} />;

  if (name.startsWith("material:") && pathData) {
    return (
      <Svg height={size} viewBox="0 -960 960 960" width={size}>
        <Path d={pathData} fill={color} />
      </Svg>
    );
  }

  const curatedName = curatedIconNames.has(name)
    ? (name as RecordGlyphName)
    : "bank";

  return <RecordGlyph color={color} name={curatedName} size={size} />;
}
