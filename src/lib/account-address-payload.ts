export function addressPayloadFromForm(formData: FormData): Record<string, FormDataEntryValue | boolean> {
  return {
    ...Object.fromEntries(formData.entries()),
    isDefault: formData.has("isDefault"),
  };
}
