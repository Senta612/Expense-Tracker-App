import { previewExpense } from '../transactions';
import { splitMoney, currencyCode } from '../ledger';
// src/components/ExpenseForm.js
import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, TextInput } from 'react-native';
import { Button, Text, IconButton, Surface } from 'react-native-paper';
import DateTimePicker from '@react-native-community/datetimepicker';
import AmountInput from './AmountInput';
import { useExpenses } from '../context/ExpenseContext';

const ExpenseForm = ({ periodStart, periodEnd, budgetPeriod, initialData, onSaveData, colors, currency, categories, paymentModes, upiApps, availableBalance }) => {
    const { showAlert, expenses } = useExpenses();

    const [name, setName] = useState(initialData?.name || '');
    const [amount, setAmount] = useState(initialData?.amount?.toString() || '');
    const [category, setCategory] = useState(initialData?.category || categories[0] || 'Food');
    const [paymentMode, setPaymentMode] = useState(initialData?.paymentMode || paymentModes[0] || 'UPI');
    const [paymentApp, setPaymentApp] = useState(initialData?.paymentApp || null);
    const [description, setDescription] = useState(initialData?.description || '');
    const [date, setDate] = useState(initialData ? new Date(initialData.date) : new Date());

    const [detailsOpen, setDetailsOpen] = useState(Boolean(initialData?.description));
    const recent = React.useMemo(() => {
        const history = expenses.filter(row => row.type !== 'income')
            .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
        const byRecency = (options, field) => {
            const allowed = new Set(options);
            const ordered = new Set();
            for (const row of history) {
                if (allowed.has(row[field])) ordered.add(row[field]);
            }
            return [...ordered, ...options.filter(value => !ordered.has(value))];
        };
        return {
            categories: byRecency(categories, 'category'),
            modes: byRecency(paymentModes, 'paymentMode'),
        };
    }, [expenses, categories, paymentModes]);

    const [spreadDays, setSpreadDays] = useState('1');
    const [showPicker, setShowPicker] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const enteredAmount = /^\d*\.?\d+$/.test(amount) ? Number(amount) : 0;
    const days = initialData ? 1 : Math.max(1, parseInt(spreadDays, 10) || 1);
    const code = currencyCode(currency);
    const amounts = React.useMemo(() => {
        if (!enteredAmount) return null;
        try {
            return splitMoney(enteredAmount, days, code);
        } catch {
            return null;
        }
    }, [enteredAmount, days, code]);
    const remainingAfter = amounts
        ? previewExpense(availableBalance, initialData, date, amounts, periodStart, periodEnd)
        : availableBalance;

    const handleSave = () => {
        // Basic sanitization
        const trimmedName = (name || '').trim();
        const totalAmount = /^\d*\.?\d+$/.test(amount) ? Number(amount) : NaN;

        // Validation
        if (!trimmedName) {
            showAlert('Missing title', 'Please enter a title for the expense.');
            return;
        }
        if (!isFinite(totalAmount) || totalAmount <= 0) {
            showAlert('Invalid amount', 'Enter a valid amount greater than 0.');
            return;
        }
        if (!(date instanceof Date) || isNaN(date.getTime())) {
            showAlert('Invalid date', 'Please choose a valid date.');
            return;
        }
        if (!categories || !categories.includes(category)) {
            showAlert('Invalid category', 'Please choose a valid category.');
            return;
        }
        if (!amounts) {
            showAlert('Invalid amount or split', 'Check the currency precision. Use up to 366 days and at least one minor currency unit per day.');
            return;
        }

        setIsSaving(true);
        if (days > 1 && !initialData) {
            const payloads = [];

            for (let i = 0; i < days; i++) {
                const nextDate = new Date(date);
                nextDate.setDate(nextDate.getDate() + i);

                payloads.push({
                    id: Date.now().toString() + '-' + i,
                    type: 'expense',
                    name: `${trimmedName} (Day ${i + 1}/${days})`,
                    amount: amounts[i],
                    category,
                    description,
                    date: nextDate.toISOString(),
                    paymentMode,
                    paymentApp: paymentMode === 'UPI' ? paymentApp : null,
                });
            }
            onSaveData({ payload: payloads, resetLoading: () => setIsSaving(false) });

        } else {
            const payload = {
                id: initialData ? initialData.id : Date.now().toString(),
                type: 'expense',
                name: trimmedName,
                amount: totalAmount,
                category,
                description,
                date: date.toISOString(),
                paymentMode,
                paymentApp: paymentMode === 'UPI' ? paymentApp : null,
            };
            onSaveData({ payload, resetLoading: () => setIsSaving(false) });
        }
    };

    const Label = ({ icon, text }) => (
        <View style={styles.labelRow}>
            <IconButton icon={icon} size={18} iconColor={colors.textSec} style={{ margin: 0, marginRight: 5 }} />
            <Text style={[styles.label, { color: colors.textSec }]}>{text}</Text>
        </View>
    );

    return (
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <AmountInput amount={amount} setAmount={setAmount} currency={currency} isIncome={false} color={colors.error} />

            <View style={styles.liveCalc}>
                <Text style={{ color: colors.textSec }}>Balance: {currency}{availableBalance.toLocaleString(undefined)}</Text>
                <Text style={{ color: colors.textSec }}> → </Text>
                <Text style={{ color: remainingAfter < 0 ? colors.error : colors.text, fontWeight: 'bold' }}>
                    {enteredAmount > 0 && !amounts ? 'Check amount or split' : 'After: ' + currency + remainingAfter.toLocaleString(undefined)}
                </Text>
            </View>

            <Surface style={[styles.formSection, { backgroundColor: colors.surface }]}>
                <Label icon="format-title" text="Expense Title" />
                <TextInput style={[styles.simpleInput, { backgroundColor: colors.inputBg, color: colors.text, borderColor: colors.border }]} placeholder="e.g. Petrol, Groceries" placeholderTextColor={colors.textSec} value={name} onChangeText={setName} />

                <Label icon="shape-outline" text="Category" />
                <View style={styles.chipWrapContainer}>
                    {recent.categories.map((cat) => (
                        <TouchableOpacity key={`exp-cat-${cat}`} onPress={() => setCategory(cat)} style={[styles.chip, category === cat ? { backgroundColor: colors.selected, borderWidth: 1, borderColor: colors.selected } : { backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border }]}>
                            <Text style={[styles.chipText, category === cat ? { color: colors.primary } : { color: colors.text }]}>{cat}</Text>
                        </TouchableOpacity>
                    ))}
                </View>

                <Label icon="credit-card-outline" text="Payment Method" />
                <View style={styles.chipWrapContainer}>
                    {recent.modes.map((mode) => (
                        <TouchableOpacity key={`exp-mode-${mode}`} onPress={() => { setPaymentMode(mode); setPaymentApp(null); }} style={[styles.chip, paymentMode === mode ? { backgroundColor: colors.selected, borderWidth: 1, borderColor: colors.selected } : { backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border }]}>
                            <Text style={[styles.chipText, paymentMode === mode ? { color: colors.primary } : { color: colors.text }]}>{mode}</Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {paymentMode === 'UPI' && upiApps && upiApps.length > 0 && (
                    <View style={styles.subOptionContainer}>
                        <View style={styles.chipWrapContainer}>
                            {upiApps.map((app) => (
                                <TouchableOpacity key={`exp-app-${app}`} onPress={() => setPaymentApp(app === paymentApp ? null : app)} style={[styles.miniChip, paymentApp === app ? { backgroundColor: colors.chip, borderColor: colors.primary } : { borderColor: colors.border }]}>
                                    <Text style={[styles.miniChipText, paymentApp === app ? { color: colors.text, fontWeight: 'bold' } : { color: colors.textSec }]}>{app}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                )}

                <Label icon="calendar-month-outline" text="Start Date" />
                <TouchableOpacity onPress={() => setShowPicker(true)} style={[styles.dateRow, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                    <Text style={[styles.dateText, { color: colors.text }]}>{date.toDateString()}</Text>
                    <IconButton icon="calendar" size={20} iconColor={colors.text} />
                </TouchableOpacity>
                {showPicker && (<DateTimePicker value={date} mode="date" display="default" onChange={(e, d) => { setShowPicker(false); if (d) setDate(d); }} />)}

                <Button
                    mode="text"
                    icon={detailsOpen ? 'chevron-up' : 'chevron-down'}
                    accessibilityState={{ expanded: detailsOpen }}
                    onPress={() => setDetailsOpen(open => !open)}
                    textColor={colors.primary}
                    contentStyle={{ minHeight: 46 }}
                >
                    {detailsOpen ? 'Hide details' : 'More details'}
                </Button>
                {detailsOpen && (
                    <View>
                        {!initialData && (
                            <>
                                <Label icon="arrow-expand-horizontal" text="Spread Over Multiple Days?" />
                                <View style={[styles.dateRow, { backgroundColor: colors.inputBg, borderColor: colors.border, paddingVertical: 4 }]}>
                                    <IconButton
                                        icon="minus"
                                        size={20}
                                        iconColor={colors.primary}
                                        onPress={() => setSpreadDays(prev => Math.max(1, parseInt(prev || 1) - 1).toString())}
                                    />
                                    <Text style={{ fontSize: 16, fontWeight: 'bold', color: colors.text }}>
                                        {spreadDays} {parseInt(spreadDays) === 1 ? 'Day' : 'Days'}
                                    </Text>
                                    <IconButton
                                        icon="plus"
                                        size={20}
                                        iconColor={colors.primary}
                                        onPress={() => setSpreadDays(prev => (parseInt(prev || 1) + 1).toString())}
                                    />
                                </View>

                                {parseInt(spreadDays) > 1 && enteredAmount > 0 && (
                                    <Text style={{ fontSize: 12, color: colors.textSec, marginTop: 6, fontStyle: 'italic', textAlign: 'center' }}>
                                        {amounts ? 'Split across ' + days + ' days. Only days in this period affect the balance.' : 'Check the amount and split duration.'}
                                    </Text>
                                )}
                            </>
                        )}

                        <Label icon="note-text-outline" text="Description (Optional)" />
                        <TextInput style={[styles.simpleInput, { backgroundColor: colors.inputBg, color: colors.text, borderColor: colors.border, height: 60, textAlignVertical: 'top' }]} placeholder="Add notes..." placeholderTextColor={colors.textSec} value={description} onChangeText={setDescription} multiline />
                    </View>
                )}

                {amounts && remainingAfter < 0 && (
                    <View style={{ backgroundColor: colors.error + '15', padding: 14, borderRadius: 16, marginTop: 16 }}>
                        <Text accessibilityLiveRegion="polite" style={{ color: colors.error, fontWeight: '700' }}>
                            {budgetPeriod} budget after saving: {new Intl.NumberFormat(undefined, {
                                style: 'currency', currency: code,
                            }).format(Math.abs(remainingAfter))} over budget
                        </Text>
                    </View>
                )}
                <Button mode="contained" onPress={handleSave} loading={isSaving} disabled={isSaving} style={[styles.saveBtn, { backgroundColor: colors.action }]} textColor="#FFF" labelStyle={{ fontSize: 16, fontWeight: 'bold' }}>
                    {isSaving ? "Saving..." : "Save Expense"}
                </Button>
            </Surface>
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    scrollContent: { flexGrow: 1, paddingBottom: 20 },
    liveCalc: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginBottom: 20 },
    formSection: { borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, paddingBottom: 40 },
    labelRow: { flexDirection: 'row', alignItems: 'center', marginTop: 15, marginBottom: 5 },
    label: { fontSize: 13, fontWeight: 'bold', textTransform: 'uppercase' },
    simpleInput: { borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, fontSize: 15, borderWidth: 1, marginBottom: 5 },
    chipWrapContainer: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 5 },
    chip: { paddingVertical: 11, paddingHorizontal: 16, borderRadius: 16, marginBottom: 8, marginRight: 8 },
    chipText: { fontSize: 13, fontWeight: '600' },
    subOptionContainer: { marginTop: 5, marginBottom: 5 },
    miniChip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, marginRight: 8, marginBottom: 8 },
    miniChipText: { fontSize: 12 },
    dateRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 12, borderWidth: 1 },
    dateText: { fontSize: 15, fontWeight: '500' },
    saveBtn: { marginTop: 24, paddingVertical: 7, borderRadius: 18, marginBottom: 20 },
});

export default ExpenseForm;