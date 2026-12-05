'use client';

import React, { useState } from 'react';
import { Button, Card, CardContent, Chip, Input, Label, TextField, toast } from '@heroui/react';
import { Calendar, Pencil, Plus, TrashBin } from '@gravity-ui/icons';
import type { CustomHoliday } from '@/lib/database-helpers';
import { addCustomHoliday, deleteCustomHoliday, adminUpdateHoliday, subscribeCustomHolidays } from '@/lib/database-helpers';
import { formatDate, convertDigits } from '@/lib/utils';
import { useI18n } from '@/lib/i18n';
import { AppModal, ConfirmModal } from '@/components/app/app-modal';
import { HolidayDateCalendar } from '@/components/app/calendar-picker';

export function HolidaysTab() {
  const { t, lang } = useI18n();
  const [holidays, setHolidays] = useState<CustomHoliday[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editHoliday, setEditHoliday] = useState<CustomHoliday | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<CustomHoliday | null>(null);

  // Add form
  const [date, setDate] = useState('');
  const [name, setName] = useState('');
  const [rate, setRate] = useState(2);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    const unsub = subscribeCustomHolidays((list) => {
      setHolidays([...list].sort((a, b) => a.date.localeCompare(b.date)));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const handleAdd = async () => {
    setError('');
    if (!date || !name.trim()) {
      setError(t('errDateNameRequired'));
      return;
    }
    setSaving(true);
    try {
      await addCustomHoliday({ date, name: name.trim(), rate });
      toast.success(t('toastHolidayAdded'));
      setShowAdd(false);
      setDate(''); setName(''); setRate(2);
    } catch {
      toast.danger(t('toastHolidayAddFailed'));
    }
    setSaving(false);
  };

  const handleEdit = async () => {
    if (!editHoliday) return;
    setError('');
    if (!editHoliday.date || !editHoliday.name.trim()) {
      setError(t('errDateNameRequired'));
      return;
    }
    setSaving(true);
    try {
      await adminUpdateHoliday(editHoliday.id, { date: editHoliday.date, name: editHoliday.name.trim(), rate: editHoliday.rate });
      toast.success(t('toastHolidayUpdated'));
      setEditHoliday(null);
    } catch {
      toast.danger(t('toastHolidayUpdateFailed'));
    }
    setSaving(false);
  };

  const handleDelete = async () => {
    const h = confirmDelete;
    setConfirmDelete(null);
    if (!h) return;
    try {
      await deleteCustomHoliday(h.id);
      toast.success(t('toastHolidayDeleted'));
    } catch {
      toast.danger(t('toastHolidayDeleteFailed'));
    }
  };

  const rateOptions = ['2', '1.5', '3', '1'];

  return (
    <div className="space-y-4">
      <Card variant="secondary">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Calendar className="size-4 text-accent" /> {t('holidaysTitle')}
            </h3>
            <p className="text-xs text-muted">{t('holidaysDesc')}</p>
          </div>
          <Button onPress={() => { setError(''); setShowAdd(true); }}>
            <Plus className="size-4" /> {t('addHoliday')}
          </Button>
        </CardContent>
      </Card>

      {loading ? (
        <p className="py-8 text-center text-sm text-muted">{t('loading')}</p>
      ) : holidays.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{t('noHolidaysHint')}</p>
      ) : (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
          {holidays.map((h) => (
            <Card key={h.id} variant="secondary">
              <CardContent className="flex items-center justify-between gap-2 p-3.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-foreground">{h.name}</div>
                  <div className="text-xs text-muted">{formatDate(h.date, lang)}</div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Chip size="sm" color="warning">×{convertDigits(h.rate, lang)}</Chip>
                  <Button variant="ghost" isIconOnly size="sm" onPress={() => { setEditHoliday(h); }} aria-label={t('edit')}>
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button variant="ghost" isIconOnly size="sm" onPress={() => setConfirmDelete(h)} aria-label={t('delete')} className="text-danger">
                    <TrashBin className="size-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add modal */}
      <AppModal
        isOpen={showAdd}
        onOpenChange={setShowAdd}
        title={t('newHolidayTitle')}
        placement="bottom"
        footer={
          <>
            <Button variant="ghost" onPress={() => setShowAdd(false)}>{t('cancel')}</Button>
            <Button onPress={handleAdd} isPending={saving} isDisabled={saving}>{t('add')}</Button>
          </>
        }
      >
        <div className="space-y-4">
          {error && <div className="rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{error}</div>}
          <div>
            <Label className="mb-1.5 block">{t('date')}</Label>
            <HolidayDateCalendar
              value={date}
              onChange={setDate}
              locale={lang === 'bn' ? 'bn-BD' : 'en-US'}
              ariaLabel={t('date')}
              markedDates={holidays.map((h) => h.date)}
            />
          </div>
          <TextField value={name} onChange={setName} fullWidth>
            <Label>{t('holidayName')}</Label>
            <Input placeholder={t('holidayNamePlaceholder')} />
          </TextField>
          <div>
            <Label className="mb-1 block">{t('rateMultiplier')}</Label>
            <div className="flex flex-wrap gap-1.5">
              {rateOptions.map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => setRate(parseFloat(o))}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
                    rate === parseFloat(o) ? 'border-accent/50 bg-accent-soft text-accent-foreground' : 'border-border bg-surface text-muted'
                  }`}
                >
                  ×{convertDigits(o, lang)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </AppModal>

      {/* Edit modal */}
      <AppModal
        isOpen={!!editHoliday}
        onOpenChange={(o) => !o && setEditHoliday(null)}
        title={t('editHolidayTitle')}
        placement="bottom"
        footer={
          <>
            <Button variant="ghost" onPress={() => setEditHoliday(null)}>{t('cancel')}</Button>
            <Button onPress={handleEdit} isPending={saving} isDisabled={saving}>{t('saveChanges')}</Button>
          </>
        }
      >
        {editHoliday && (
          <div className="space-y-4">
            {error && <div className="rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{error}</div>}
            <div>
              <Label className="mb-1.5 block">{t('date')}</Label>
              <HolidayDateCalendar
                value={editHoliday.date}
                onChange={(v) => setEditHoliday({ ...editHoliday, date: v })}
                locale={lang === 'bn' ? 'bn-BD' : 'en-US'}
                ariaLabel={t('date')}
                markedDates={holidays.map((h) => h.date)}
              />
            </div>
            <TextField value={editHoliday.name} onChange={(v) => setEditHoliday({ ...editHoliday, name: v })} fullWidth>
              <Label>{t('holidayName')}</Label>
              <Input />
            </TextField>
            <div>
              <Label className="mb-1 block">{t('rateMultiplier')}</Label>
              <div className="flex flex-wrap gap-1.5">
                {rateOptions.map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setEditHoliday({ ...editHoliday, rate: parseFloat(o) })}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
                      editHoliday.rate === parseFloat(o) ? 'border-accent/50 bg-accent-soft text-accent-foreground' : 'border-border bg-surface text-muted'
                    }`}
                  >
                    ×{convertDigits(o, lang)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </AppModal>

      <ConfirmModal
        isOpen={!!confirmDelete}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        title={t('deleteHolidayTitle')}
        message={t('deleteHolidayDesc', { name: confirmDelete?.name ?? '', date: confirmDelete ? formatDate(confirmDelete.date, lang) : '' })}
        confirmLabel={t('confirmDelete')}
        cancelLabel={t('cancel')}
      />
    </div>
  );
}
