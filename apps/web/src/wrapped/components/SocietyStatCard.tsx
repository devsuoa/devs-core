import type { CSSProperties, Ref } from "react";
import { OnCard } from "./OnCard";
import { OutlinedText } from "./OutlinedText";
import { CenteredText, Layer } from "./Placed";
import { DISPLAY_FONT, TEXT_FONT } from "../theme/fonts";

const CARD_CENTER_X = 433;

const labelStyle: CSSProperties = {
  fontFamily: TEXT_FONT,
  fontWeight: 700,
  fontSize: 32,
  lineHeight: 1.5,
  color: "#FFFFFF",
};

const captionStyle: CSSProperties = { ...labelStyle, fontWeight: 500 };

const valueStyle: CSSProperties = {
  fontFamily: DISPLAY_FONT,
  fontSize: 200,
  lineHeight: 1.5,
};

interface SocietyStatCardProps {
  label: string;
  value: string;
  caption: string;
  ref?: Ref<HTMLDivElement>;
}

export function SocietyStatCard({ label, value, caption, ref }: SocietyStatCardProps) {
  return (
    <OnCard>
      <Layer ref={ref}>
        <CenteredText centerX={CARD_CENTER_X - 4} top={95} style={valueStyle}>
          <OutlinedText
            fill={["#FFFFFF", "#999999"]}
            stroke={{ width: 8, colors: ["#753EFF", "#A77FFF"] }}
          >
            {value}
          </OutlinedText>
        </CenteredText>
        <CenteredText centerX={CARD_CENTER_X} top={95} style={labelStyle}>
          {label}
        </CenteredText>
        <CenteredText centerX={CARD_CENTER_X} top={386} style={captionStyle}>
          {caption}
        </CenteredText>
      </Layer>
    </OnCard>
  );
}
