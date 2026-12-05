'use client';

import React from 'react';
import {
  AlertDialog,
  Button,
  ModalBackdrop,
  ModalBody,
  ModalCloseTrigger,
  ModalContainer,
  ModalDialog,
  ModalFooter,
  ModalHeader,
  ModalHeading,
} from '@heroui/react';
import { Xmark } from '@gravity-ui/icons';

/**
 * App-wide modal wrapper using HeroUI v3's controlled overlay pattern:
 * ModalBackdrop (React Aria ModalOverlay) > ModalContainer (RAC Modal) >
 * ModalDialog (RAC Dialog). Controlled via isOpen / onOpenChange so it can
 * be opened programmatically from anywhere.
 */
export interface AppModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'cover' | 'full';
  placement?: 'auto' | 'top' | 'center' | 'bottom';
  isDismissable?: boolean;
}

export function AppModal({
  isOpen,
  onOpenChange,
  title,
  children,
  footer,
  size = 'md',
  placement = 'center',
  isDismissable = true,
}: AppModalProps) {
  return (
    <ModalBackdrop isOpen={isOpen} onOpenChange={onOpenChange} isDismissable={isDismissable}>
      <ModalContainer placement={placement} size={size}>
        <ModalDialog role="dialog" aria-label={title}>
          <ModalHeader className="flex items-center justify-between">
            <ModalHeading>{title}</ModalHeading>
            <ModalCloseTrigger
              aria-label="close"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-secondary hover:text-foreground"
            >
              <Xmark className="size-4" />
            </ModalCloseTrigger>
          </ModalHeader>
          <ModalBody>{children}</ModalBody>
          {footer && <ModalFooter>{footer}</ModalFooter>}
        </ModalDialog>
      </ModalContainer>
    </ModalBackdrop>
  );
}

/**
 * Confirmation dialog built on HeroUI v3's AlertDialog using only the
 * documented compound parts (Trigger-less controlled Backdrop > Container >
 * Dialog > Header/Icon/Heading + Body + Footer/CloseTrigger). The props API
 * is identical to the previous implementation, so every existing caller
 * keeps working — it just renders as a proper WAI-ARIA alert dialog now
 * (focus trap, explicit action required, status icon, ESC/backdrop guarded).
 */
export function ConfirmModal({
  isOpen,
  onCancel,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
}: {
  isOpen: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
}) {
  return (
    <AlertDialog isOpen={isOpen} onOpenChange={(o) => !o && onCancel()}>
      <AlertDialog.Backdrop variant="blur">
        <AlertDialog.Container placement="center" size="sm">
          <AlertDialog.Dialog aria-label={title}>
            <AlertDialog.Header>
              <AlertDialog.Icon status="danger" />
              <AlertDialog.Heading>{title}</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body>
              <p className="text-sm text-foreground">{message}</p>
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Button variant="ghost" slot="close">{cancelLabel}</Button>
              <Button variant="danger" slot="close" onPress={onConfirm}>
                {confirmLabel}
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  );
}
