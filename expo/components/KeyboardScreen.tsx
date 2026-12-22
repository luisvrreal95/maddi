import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform } from "react-native";

/** The outermost element of every screen that holds a text field, so the keyboard never covers it. */
export function KeyboardScreen({ children, offset = 0 }: { children: ReactNode; offset?: number }) {
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={offset}
    >
      {children}
    </KeyboardAvoidingView>
  );
}
