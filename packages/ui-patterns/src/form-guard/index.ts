// Internal: the public API is `@workspace/ui-patterns/form`, which re-exports
// what apps need from here.
export { shouldBlockOverlayDismiss } from "./dismiss.js";
export {
  FormGuardProvider,
  useFormGuard,
  useRegisterFormState,
  type DiscardPromptProps,
  type FormGuardHandle,
} from "./use-form-guard.js";
