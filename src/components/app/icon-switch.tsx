'use client';

import React from 'react';
import { Switch } from '@heroui/react';

/**
 * Animated settings switch with on/off icons — built exactly on the HeroUI v3
 * Switch compound API (Switch.Content / Switch.Control / Switch.Thumb /
 * Switch.Icon + render-props isSelected).
 *
 * The thumb slides with HeroUI's built-in transition, the track color
 * animates via `selectedControlClass`, and the icon cross-fades between the
 * off and on states.
 */

export interface IconSwitchProps {
  isSelected: boolean;
  onChange: (selected: boolean) => void;
  /** Icon shown when OFF (left of the toggle). */
  offIcon: React.ComponentType<{ className?: string }>;
  /** Icon shown when ON. */
  onIcon: React.ComponentType<{ className?: string }>;
  /** Extra classes for the track when selected, e.g. "bg-green-500/80". */
  selectedControlClass?: string;
  ariaLabel: string;
  size?: 'sm' | 'md' | 'lg';
  isDisabled?: boolean;
}

export function IconSwitch({
  isSelected,
  onChange,
  offIcon: OffIcon,
  onIcon: OnIcon,
  selectedControlClass = '',
  ariaLabel,
  size = 'lg',
  isDisabled = false,
}: IconSwitchProps) {
  return (
    <Switch
      size={size}
      isSelected={isSelected}
      onChange={onChange}
      isDisabled={isDisabled}
      aria-label={ariaLabel}
    >
      {({ isSelected: selected }) => (
        <Switch.Content>
          <Switch.Control className={selected ? selectedControlClass : ''}>
            <Switch.Thumb>
              <Switch.Icon>
                {selected ? (
                  <OnIcon className="size-3 text-inherit opacity-100" />
                ) : (
                  <OffIcon className="size-3 text-inherit opacity-70" />
                )}
              </Switch.Icon>
            </Switch.Thumb>
          </Switch.Control>
        </Switch.Content>
      )}
    </Switch>
  );
}

/**
 * A full settings row: icon + title + description on the left, animated
 * IconSwitch on the right. Used on Settings pages (user + admin).
 */
export function IconSwitchRow({
  icon: Icon,
  iconClass = '',
  title,
  description,
  isSelected,
  onChange,
  offIcon,
  onIcon,
  selectedControlClass,
  isDisabled,
}: {
  icon: React.ComponentType<{ className?: string }>;
  iconClass?: string;
  title: string;
  description?: string;
  isSelected: boolean;
  onChange: (selected: boolean) => void;
  offIcon: React.ComponentType<{ className?: string }>;
  onIcon: React.ComponentType<{ className?: string }>;
  selectedControlClass?: string;
  isDisabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
      <div className="flex min-w-0 items-center gap-3">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft ${iconClass}`}>
          <Icon className="size-4" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-foreground">{title}</div>
          {description && <div className="text-xs text-muted">{description}</div>}
        </div>
      </div>
      <IconSwitch
        isSelected={isSelected}
        onChange={onChange}
        offIcon={offIcon}
        onIcon={onIcon}
        selectedControlClass={selectedControlClass}
        ariaLabel={title}
        isDisabled={isDisabled}
      />
    </div>
  );
}
