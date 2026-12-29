import type { AuthPreviewProps } from "../auth-data.fixture.js";
import { mountAccountPreview } from "../user-profile-form/html.preview.js";

export const mountPreview = (props: AuthPreviewProps) => mountAccountPreview({ ...props, example: "security" });
