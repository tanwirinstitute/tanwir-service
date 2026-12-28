import { Alert, Button, Field, Select, Stack, TextInput } from "@/components/ui";
import type { Templates } from "../_lib/useTemplates";
import { newsletter } from "../_lib/newsletter";

export default function TemplateControls({ templates, canCompose }: { templates: Templates; canCompose: boolean }) {
  return (
    <Stack gap="sm">
      <Select label="Template" value="" onValueChange={templates.load} disabled={templates.saving}>
        <option value="">Load a template…</option>
        <optgroup label="Built in">
          <option value="builtin">{newsletter.name}</option>
        </optgroup>
        {templates.saved.length > 0 && (
          <optgroup label="Shared templates">
            {templates.saved.map(({ name }) => <option key={name} value={`saved:${name}`}>{name}</option>)}
          </optgroup>
        )}
      </Select>
      <Select label="Email layout" value={templates.layout} onValueChange={templates.changeLayout}>
        <option value="standard">Standard</option>
        <option value="newsletter">Newsletter</option>
      </Select>
      <Field label="Template name" htmlFor="ec-template-name" hint="Save the layout, subject and message for everyone in the email console.">
        <div className="ec-actions">
          <TextInput id="ec-template-name" placeholder="Name your template" maxLength={80}
            value={templates.name} onValueChange={templates.setName} disabled={templates.saving} />
          <Button loading={templates.saving} disabled={!canCompose || !templates.name.trim()} onClick={templates.save}>
            Save template
          </Button>
        </div>
      </Field>
      {templates.message && <span role="status">{templates.message}</span>}
      {templates.error && <Alert>Couldn’t load shared templates. <Button onClick={templates.reload}>Retry</Button></Alert>}
    </Stack>
  );
}
