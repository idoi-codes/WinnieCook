import AuthScreen from "@/components/AuthScreen";
import OnboardingWizard from "@/components/OnboardingWizard";
import WinnieCookApp from "@/components/WinnieCookApp";
import { getCurrentUser } from "@/lib/auth";
import { getAppState } from "@/lib/server-data";
import { ingredientChoices } from "@/lib/preferences";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return <AuthScreen />;
  }

  const state = await getAppState(sessionUser.id);
  if (!state) {
    return <AuthScreen />;
  }

  if (!state.settings || !state.settings.onboardingDone) {
    return (
      <OnboardingWizard
        user={state.user}
        ingredientNames={ingredientChoices(
          state.ingredients.map((ing) => ing.name)
        )}
        initialSettings={state.settings}
      />
    );
  }

  return <WinnieCookApp initialState={state} />;
}
