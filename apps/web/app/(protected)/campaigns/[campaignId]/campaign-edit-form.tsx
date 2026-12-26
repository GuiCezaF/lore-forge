"use client";

import type { FormEvent } from "react";
import {
  fieldCaptionClassName,
  fieldLabelClassName,
  inputClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
  surfaceClassName,
  textareaClassName,
} from "@/app/components/app-ui";

type CampaignEditFormProps = {
  name: string;
  description: string;
  labels: {
    name: string;
    descriptionLabel: string;
    cancel: string;
    save: string;
  };
  onNameChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onCancel: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export function CampaignEditForm({
  name,
  description,
  labels,
  onNameChange,
  onDescriptionChange,
  onCancel,
  onSubmit,
}: CampaignEditFormProps) {
  return (
    <form onSubmit={onSubmit} className={`${surfaceClassName} space-y-4 p-6`}>
      <label className={fieldLabelClassName}>
        <span className={fieldCaptionClassName}>{labels.name}</span>
        <input
          type="text"
          required
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          className={inputClassName}
        />
      </label>
      <label className={fieldLabelClassName}>
        <span className={fieldCaptionClassName}>{labels.descriptionLabel}</span>
        <textarea
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
          className={textareaClassName}
        />
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className={secondaryButtonClassName}
        >
          {labels.cancel}
        </button>
        <button type="submit" className={primaryButtonClassName}>
          {labels.save}
        </button>
      </div>
    </form>
  );
}
