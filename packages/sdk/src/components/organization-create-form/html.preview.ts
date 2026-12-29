import type { AuthPreviewProps } from "../auth-data.fixture.js";
import { mountOrganizationForm } from "../organization-profile-form/html.preview.js";

export const mountPreview = (props: AuthPreviewProps) =>
  mountOrganizationForm({ ...props, mode: "create" });
