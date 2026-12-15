import { useParams } from "react-router";
import {
  EfoyMobileScreen,
  type MobileScreenId,
} from "../components/mobile-showcase/EfoyMobileScreens";
import { PhoneFrame } from "../components/mobile-showcase/PhoneFrame";

const VALID_SCREENS = new Set<MobileScreenId>([
  "login",
  "register",
  "posHome",
  "oneTimeSale",
  "paymentRequest",
  "paymentSuccess",
  "receipt",
  "history",
]);

const DARK_SCREENS = new Set<MobileScreenId>([
  "paymentRequest",
  "paymentSuccess",
]);

export function AppPreviewPage() {
  const { screenId } = useParams<{ screenId: string }>();
  const resolved: MobileScreenId =
    screenId && VALID_SCREENS.has(screenId as MobileScreenId)
      ? (screenId as MobileScreenId)
      : "posHome";

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F7FA] p-6">
      <PhoneFrame
        variant="showcase"
        darkScreen={DARK_SCREENS.has(resolved)}
      >
        <EfoyMobileScreen screen={resolved} />
      </PhoneFrame>
    </div>
  );
}
