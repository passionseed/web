/**
 * MilestoneFormFields - Reusable form field components for milestone creation/editing
 * Small, modular components following single responsibility principle
 */

"use client";

import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MilestoneStatus } from "@/types/journey";

// ========================================
// TITLE FIELD
// ========================================
interface TitleFieldProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string;
}

export function TitleField({ value, onChange, disabled, error }: TitleFieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor="milestone-title" className="text-slate-200">
        Title <span className="text-red-400">*</span>
      </Label>
      <Input
        id="milestone-title"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Enter milestone title"
        disabled={disabled}
        maxLength={500}
        className="bg-slate-900 border-slate-700 text-slate-100 focus:ring-inset"
      />
      <div className="flex justify-between text-xs">
        <span className="text-slate-500">{value.length} / 500 characters</span>
        {error && <span className="text-red-400">{error}</span>}
      </div>
    </div>
  );
}

// ========================================
// DESCRIPTION FIELD
// ========================================
interface DescriptionFieldProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function DescriptionField({ value, onChange, disabled }: DescriptionFieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor="milestone-description" className="text-slate-200">
        Description
      </Label>
      <Textarea
        id="milestone-description"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Brief description of this milestone"
        disabled={disabled}
        rows={3}
        maxLength={2000}
        className="bg-slate-900 border-slate-700 text-slate-100 resize-none"
      />
      <span className="text-xs text-slate-500">{value.length} / 2000 characters</span>
    </div>
  );
}

// ========================================
// DETAILS FIELD
// ========================================
interface DetailsFieldProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function DetailsField({ value, onChange, disabled }: DetailsFieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor="milestone-details" className="text-slate-200">
        Detailed Notes
      </Label>
      <Textarea
        id="milestone-details"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Add detailed notes, requirements, or context"
        disabled={disabled}
        rows={6}
        maxLength={10000}
        className="bg-slate-900 border-slate-700 text-slate-100 resize-none"
      />
      <span className="text-xs text-slate-500">{value.length} / 10,000 characters</span>
    </div>
  );
}

// ========================================
// PROGRESS SLIDER
// ========================================
interface ProgressSliderProps {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

// ========================================
// STATUS SELECTOR
// ========================================
interface StatusSelectorProps {
  value: MilestoneStatus;
  onChange: (value: MilestoneStatus) => void;
  disabled?: boolean;
}

