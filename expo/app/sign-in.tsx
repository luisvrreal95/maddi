import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GoogleButton } from "@/components/GoogleButton";
import { KeyboardScreen } from "@/components/KeyboardScreen";
import { SegmentedControl } from "@/components/native";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { lovable, NativeSignInError } from "@/integrations/lovable";
import { sendPasswordReset, signUpWithEmail, useAccount, type Role } from "@/lib/account";
import { getLinks } from "@/lib/api.gen";
import { font } from "@/lib/fonts";
import { readable } from "@/lib/layout";
import { signIn } from "@/lib/supabase-auth";
import { space, useThemeColors } from "@/lib/theme";

type Mode = "in" | "up";

function problemText(error: unknown): string {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (message.includes("invalid login")) return "El correo o la contraseña no coinciden.";
  if (message.includes("not confirmed")) return "Confirma tu correo con el enlace que te enviamos y vuelve a intentar.";
  if (message.includes("already registered")) return "Ya existe una cuenta con ese correo. Inicia sesión.";
  if (message.includes("password")) return "La contraseña debe tener al menos 6 caracteres.";
  if (message.includes("rate limit")) return "Demasiados intentos. Espera unos minutos y vuelve a intentar.";
  return "No pudimos completar la operación. Revisa tu conexión e inténtalo de nuevo.";
}

export default function SignInScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { session } = useAccount();
  const [mode, setMode] = useState<Mode>("in");
  const [role, setRole] = useState<Role>("business");
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // The screen closes itself the moment a session exists, however it arrived.
  useEffect(() => {
    if (!session) return;
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [session]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    setNotice(null);
    try {
      await work();
    } catch (error) {
      setProblem(problemText(error));
    } finally {
      setBusy(false);
    }
  };

  const submit = () =>
    run(async () => {
      const mail = email.trim().toLowerCase();
      if (!mail || !password) {
        setProblem("Escribe tu correo y tu contraseña.");
        return;
      }
      if (mode === "in") {
        await signIn(mail, password);
        return;
      }
      if (!fullName.trim()) {
        setProblem("Escribe tu nombre.");
        return;
      }
      const result = await signUpWithEmail({
        email: mail,
        password,
        fullName: fullName.trim(),
        role,
        companyName: companyName.trim(),
      });
      if (result.needsConfirmation) {
        setMode("in");
        setPassword("");
        setNotice(`Te enviamos un enlace a ${mail}. Confirma tu correo y luego inicia sesión aquí.`);
      }
    });

  const google = () =>
    run(async () => {
      const result = await lovable.auth.signInWithOAuth("google");
      if (!result.error) return;
      // Closing the browser is not a failure.
      if (result.error instanceof NativeSignInError && result.error.code === "cancelled") return;
      setProblem("No pudimos iniciar sesión con Google. Inténtalo de nuevo.");
    });

  const forgot = () =>
    run(async () => {
      const mail = email.trim().toLowerCase();
      if (!mail) {
        setProblem("Escribe tu correo para enviarte el enlace.");
        return;
      }
      await sendPasswordReset(mail);
      setNotice(`Te enviamos a ${mail} un enlace para restablecer tu contraseña.`);
    });

  const openLink = async (which: "privacyUrl" | "termsUrl") => {
    try {
      const links = await getLinks();
      await Linking.openURL(links[which]);
    } catch {
      setProblem("No pudimos abrir la página. Inténtalo de nuevo.");
    }
  };

  const inputStyle = { fontFamily: font.regular };

  return (
    <KeyboardScreen>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{
          ...readable,
          gap: space.inset,
          paddingHorizontal: space.margin,
          paddingTop: space.margin,
          paddingBottom: insets.bottom + space.group,
        }}
      >
        <SegmentedControl<Mode>
          options={[
            { label: "Iniciar sesión", value: "in" },
            { label: "Crear cuenta", value: "up" },
          ]}
          value={mode}
          onChange={(next) => {
            setMode(next);
            setProblem(null);
          }}
        />

        <GoogleButton onPress={() => void google()} disabled={busy} />

        <Text className="text-center text-[13px] text-muted-foreground">o con tu correo</Text>

        {mode === "up" ? (
          <View style={{ gap: space.item }}>
            <Text className="text-[13px] text-muted-foreground">¿Cómo usarás Maddi?</Text>
            <SegmentedControl<Role>
              options={[
                { label: "Anuncio mi marca", value: "business" },
                { label: "Tengo espectaculares", value: "owner" },
              ]}
              value={role}
              onChange={setRole}
            />
            <Input
              value={fullName}
              onChangeText={setFullName}
              placeholder="Nombre completo"
              placeholderTextColor={colors.mutedForeground}
              accessibilityLabel="Nombre completo"
              autoComplete="name"
              textContentType="name"
              style={inputStyle}
            />
            <Input
              value={companyName}
              onChangeText={setCompanyName}
              placeholder="Empresa (opcional)"
              placeholderTextColor={colors.mutedForeground}
              accessibilityLabel="Empresa, opcional"
              autoComplete="organization"
              textContentType="organizationName"
              style={inputStyle}
            />
          </View>
        ) : null}

        <View style={{ gap: space.item }}>
          <Input
            value={email}
            onChangeText={setEmail}
            placeholder="Correo"
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel="Correo"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            style={inputStyle}
          />
          <Input
            value={password}
            onChangeText={setPassword}
            placeholder="Contraseña"
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel="Contraseña"
            secureTextEntry
            autoCapitalize="none"
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            textContentType={mode === "in" ? "password" : "newPassword"}
            onSubmitEditing={() => void submit()}
            style={inputStyle}
          />
        </View>

        {problem ? (
          <Text accessibilityLiveRegion="polite" className="text-[15px] leading-[22px] text-destructive">
            {problem}
          </Text>
        ) : null}
        {notice ? (
          <Text accessibilityLiveRegion="polite" className="text-[15px] leading-[22px] text-primary">
            {notice}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => void submit()}
          className="min-h-[52px] items-center justify-center rounded-control bg-primary active:opacity-80"
        >
          {busy ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <Text weight="semibold" className="text-[17px] text-primary-foreground">
              {mode === "in" ? "Iniciar sesión" : "Crear cuenta"}
            </Text>
          )}
        </Pressable>

        {mode === "in" ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void forgot()}
            className="min-h-[44px] items-center justify-center active:opacity-60"
          >
            <Text weight="medium" className="text-[15px] text-primary">
              Olvidé mi contraseña
            </Text>
          </Pressable>
        ) : (
          <View className="flex-row flex-wrap items-center justify-center">
            <Text className="text-[13px] text-muted-foreground">Al crear tu cuenta aceptas los </Text>
            <Pressable accessibilityRole="link" onPress={() => void openLink("termsUrl")} className="min-h-[44px] justify-center active:opacity-60">
              <Text weight="medium" className="text-[13px] text-primary">
                Términos
              </Text>
            </Pressable>
            <Text className="text-[13px] text-muted-foreground"> y el </Text>
            <Pressable accessibilityRole="link" onPress={() => void openLink("privacyUrl")} className="min-h-[44px] justify-center active:opacity-60">
              <Text weight="medium" className="text-[13px] text-primary">
                Aviso de privacidad
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </KeyboardScreen>
  );
}
