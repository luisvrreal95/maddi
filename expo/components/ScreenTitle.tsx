import { Text } from "@/components/ui/Text";

/** The name of a tab's place, set once at the top of its scroll content. */
export function ScreenTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" weight="bold" className="text-[34px] leading-[42px]" style={{ letterSpacing: -1 }}>
      {children}
    </Text>
  );
}
