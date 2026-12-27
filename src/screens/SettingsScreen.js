import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Picker from 'expo-document-picker';
import { symbols, currencyCode, csv, parseBackup } from '../ledger';
import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, TextInput, ScrollView } from 'react-native';
import { Text, Button, Surface, IconButton, Chip, Menu, Divider } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useExpenses } from '../context/ExpenseContext';

export default function SettingsScreen({ navigation }) {
  const {
    expenses, restoreTransactions, username, updateUsername, clearAllData,
    currency, updateCurrency,
    upiApps, addUpiApp, removeUpiApp,
    categories, addCategory, removeCategory,
    paymentModes, addPaymentMode, removePaymentMode,
    colors, showAlert, updateTheme, themeMode, // <--- NEW IMPORTS
    budget, budgetPeriod, updateBudgetConfig, getBalanceData
  } = useExpenses();

  const [nameInput, setNameInput] = useState(username);
  const [newAppInput, setNewAppInput] = useState('');
  const [newCatInput, setNewCatInput] = useState('');
  const [newModeInput, setNewModeInput] = useState('');
  const [budgetInput, setBudgetInput] = useState(budget?.toString() || '0');
  const [periodMenuVisible, setPeriodMenuVisible] = useState(false);

  // Theme Menu State
  const [visibleMenu, setVisibleMenu] = useState(false);
  const openMenu = () => setVisibleMenu(true);
  const closeMenu = () => setVisibleMenu(false);

  const code = currencyCode(currency);
  const [busy, setBusy] = useState(false);

  const exportFile = async format => {
    setBusy(true);
    let file;
    try {
      if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing unavailable');
      file = new File(Paths.cache, 'transactions-' + Date.now() + '.' + format);
      file.create();
      file.write(format === 'csv' ? csv(expenses) : JSON.stringify({
        version: 1, currencyCode: code, transactions: expenses
      }));
      await Sharing.shareAsync(file.uri, { mimeType: format === 'csv' ? 'text/csv' : 'application/json' });
    } catch {
      showAlert('Export failed', 'Check available storage and sharing access.');
    } finally {
      setBusy(false);
      if (file?.exists) file.delete();
    }
  };

  const importFile = async () => {
    let copy;
    setBusy(true);
    try {
      const result = await Picker.getDocumentAsync({ copyToCacheDirectory: true });
      if (result.canceled) return;
      const file = new File(result.assets[0].uri);
      if (file.uri.startsWith(Paths.cache.uri + "/")) copy = file;
      if (file.size > 5000000) throw new Error('Too large');
      const rows = parseBackup(await file.text(), code);
      showAlert('Restore transactions?', 'Import ' + rows.length + ' records in ' + code + '?', async () => {
        try {
          await restoreTransactions(rows);
          showAlert('Restored', rows.length + ' transactions imported.');
        } catch {
          showAlert('Restore failed', 'Check available storage and ensure the ledger is empty.');
        }
      }, { label: 'Restore' });
    } catch {
      showAlert('Cannot open backup', 'Choose a valid JSON backup under 5 MB matching ' + code + '.');
    } finally {
      setBusy(false);
      if (copy?.exists) copy.delete();
    }
  };

  const handleSaveName = () => { updateUsername(nameInput); showAlert("Success", "Name updated successfully!"); };
  const handleAddApp = () => { if (newAppInput.trim().length > 0) { addUpiApp(newAppInput.trim()); setNewAppInput(''); } };
  const handleAddCat = () => { if (newCatInput.trim().length > 0) { addCategory(newCatInput.trim()); setNewCatInput(''); } };
  const handleAddMode = () => { if (newModeInput.trim().length > 0) { addPaymentMode(newModeInput.trim()); setNewModeInput(''); } };

  // Use Custom Alert for Reset
  const handleReset = () => {
    showAlert("Clear transaction history?", "This will permanently delete all transactions. This cannot be undone.", () => {
      clearAllData().catch(() => showAlert('Could not clear history', 'Please retry.'));
    }, { label: 'Clear history', destructive: true });
  };

  const handleSaveBudget = async () => {
    const amt = (budgetInput || '0').toString();
    await updateBudgetConfig(amt, budgetPeriod);
    showAlert('Success', `Budget set: ${currency}${parseFloat(amt || 0).toLocaleString(undefined)} (${budgetPeriod})`);
  };

  const SectionHeader = ({ icon, title }) => (
    <View style={styles.sectionHeaderRow}>
      <IconButton icon={icon} size={20} iconColor={colors.primary} style={{ margin: 0, marginRight: 5 }} />
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>

        {/* Header with Theme Menu */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <IconButton icon="arrow-left" size={26} iconColor={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Settings</Text>

          {/* THEME SWITCHER */}
          <Menu
            visible={visibleMenu}
            onDismiss={closeMenu}
            anchor={<IconButton icon="brightness-6" iconColor={colors.text} size={24} onPress={openMenu} />}
            contentStyle={{ backgroundColor: colors.surface }}
          >
            <Menu.Item onPress={() => { updateTheme('light'); closeMenu(); }} title="Light Mode" titleStyle={{ color: colors.text }} leadingIcon="white-balance-sunny" />
            <Menu.Item onPress={() => { updateTheme('dark'); closeMenu(); }} title="Dark Mode" titleStyle={{ color: colors.text }} leadingIcon="moon-waning-crescent" />
            <Divider />
            <Menu.Item onPress={() => { updateTheme('system'); closeMenu(); }} title="System Default" titleStyle={{ color: colors.text }} leadingIcon="cellphone-cog" />
          </Menu>
        </View>

        <View style={styles.content}>

          <SectionHeader icon="account-circle-outline" title="Profile" />
          <Surface elevation={0} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.label, { color: colors.text }]}>Your Name</Text>
            <TextInput
              value={nameInput}
              onChangeText={setNameInput}
              style={[styles.input, { color: colors.text, backgroundColor: colors.inputBg, borderColor: colors.border }]}
              placeholder="Enter name"
              placeholderTextColor={colors.textSec}
            />
            <Button mode="contained" onPress={handleSaveName} buttonColor={colors.action} textColor="#FFF" style={styles.saveBtn}>Save Name</Button>
          </Surface>

          {/* Currency Section */}
          <SectionHeader icon="currency-usd" title="Currency" />
          <Surface elevation={0} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.label, { color: colors.text }]}>{expenses.length ? "Currency is locked while transactions exist." : "Choose ledger currency"}</Text>
            <View style={styles.chipRow}>
              {Object.entries(symbols).map(([optionCode, symbol]) => (
                <Chip
                  key={optionCode}
                  selected={currency === symbol}
                  disabled={expenses.length > 0}
                  onPress={() => updateCurrency(symbol).catch(() => showAlert('Currency change failed', 'Please retry.'))}
                  showSelectedCheck={false}
                  style={[styles.chip, { backgroundColor: currency === symbol ? colors.selected : colors.inputBg, borderColor: colors.border }]}
                  textStyle={{ color: currency === symbol ? colors.primary : colors.text, fontWeight: 'bold', fontSize: 16 }}
                >
                  {optionCode} {symbol}
                </Chip>
              ))}
            </View>
          </Surface>

          {/* Categories */}
          <SectionHeader icon="shape-outline" title="Categories" />
          <Surface elevation={0} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.addAppRow}>
              <TextInput value={newCatInput} onChangeText={setNewCatInput} style={[styles.input, { flex: 1, marginBottom: 0, color: colors.text, borderColor: colors.border }]} placeholder="Add new (e.g. Gym)" placeholderTextColor={colors.textSec} />
              <IconButton icon="plus-circle" iconColor={colors.primary} size={30} onPress={handleAddCat} />
            </View>
            <View style={styles.chipRow}>
              {categories.map(cat => (
                <Chip key={cat} onClose={() => removeCategory(cat)} style={[styles.chip, { backgroundColor: colors.chip }]} textStyle={{ color: colors.text }}>{cat}</Chip>
              ))}
            </View>
          </Surface>

          {/* Payment Modes */}
          <SectionHeader icon="credit-card-outline" title="Payment Modes" />
          <Surface elevation={0} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.addAppRow}>
              <TextInput value={newModeInput} onChangeText={setNewModeInput} style={[styles.input, { flex: 1, marginBottom: 0, color: colors.text, borderColor: colors.border }]} placeholder="Add new" placeholderTextColor={colors.textSec} />
              <IconButton icon="plus-circle" iconColor={colors.primary} size={30} onPress={handleAddMode} />
            </View>
            <View style={styles.chipRow}>
              {paymentModes.map(mode => (
                <Chip key={mode} onClose={() => removePaymentMode(mode)} style={[styles.chip, { backgroundColor: colors.chip }]} textStyle={{ color: colors.text }}>{mode}</Chip>
              ))}
            </View>
          </Surface>

          {/* UPI Apps */}
          <SectionHeader icon="cellphone-check" title="UPI Options" />
          <Surface elevation={0} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.addAppRow}>
              <TextInput value={newAppInput} onChangeText={setNewAppInput} style={[styles.input, { flex: 1, marginBottom: 0, color: colors.text, borderColor: colors.border }]} placeholder="Add new" placeholderTextColor={colors.textSec} />
              <IconButton icon="plus-circle" iconColor={colors.primary} size={30} onPress={handleAddApp} />
            </View>
            <View style={styles.chipRow}>
              {upiApps.map(app => (
                <Chip key={app} onClose={() => removeUpiApp(app)} style={[styles.chip, { backgroundColor: colors.chip }]} textStyle={{ color: colors.text }}>{app}</Chip>
              ))}
            </View>
          </Surface>

          {/* Budgeting */}
          <SectionHeader icon="chart-pie" title="Budget" />
          <Surface elevation={0} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.label, { color: colors.text }]}>Set Budget Amount</Text>
            <TextInput
              value={budgetInput}
              onChangeText={setBudgetInput}
              keyboardType="numeric"
              style={[styles.input, { color: colors.text, backgroundColor: colors.inputBg, borderColor: colors.border }]}
              placeholder="0"
              placeholderTextColor={colors.textSec}
            />

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.text }}>Period: {budgetPeriod}</Text>
              <Menu
                visible={periodMenuVisible}
                onDismiss={() => setPeriodMenuVisible(false)}
                anchor={<Button mode="outlined" onPress={() => setPeriodMenuVisible(true)} textColor={colors.primary}>Change Period</Button>}
                contentStyle={{ backgroundColor: colors.surface }}
              >
                <Menu.Item onPress={() => { updateBudgetConfig(budgetInput, 'Weekly'); setPeriodMenuVisible(false); }} title="Weekly" titleStyle={{ color: colors.text }} />
                <Menu.Item onPress={() => { updateBudgetConfig(budgetInput, 'Monthly'); setPeriodMenuVisible(false); }} title="Monthly" titleStyle={{ color: colors.text }} />
                <Menu.Item onPress={() => { updateBudgetConfig(budgetInput, 'Yearly'); setPeriodMenuVisible(false); }} title="Yearly" titleStyle={{ color: colors.text }} />
              </Menu>
            </View>

            <View style={{ marginTop: 12 }}>
              <Button mode="contained" onPress={handleSaveBudget} buttonColor={colors.action} textColor="#FFF" style={styles.saveBtn}>Save Budget</Button>
            </View>

            {/* Summary */}
            <View style={{ marginTop: 12 }}>
              {(() => {
                const { spentThisPeriod, incomeThisPeriod, availableBalance } = getBalanceData();
                return (
                  <>
                    <Text style={{ color: colors.textSec }}>Spent this {budgetPeriod.toLowerCase()}: {currency}{spentThisPeriod?.toLocaleString(undefined)}</Text>
                    <Text style={{ color: colors.textSec }}>Available: {currency}{availableBalance?.toLocaleString(undefined)}</Text>
                  </>
                );
              })()}
            </View>
          </Surface>

          {/* Data Management */}
          <SectionHeader icon="database-outline" title="Data" />
          <Surface elevation={0} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Button mode="outlined" onPress={handleReset} textColor={colors.error} style={{ borderColor: colors.error }}>Clear transaction history</Button>
          </Surface>

          <SectionHeader icon="database" title="Transaction history" />
          <Surface elevation={0} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={{ color: colors.text }}>Files contain private transaction details in plain text. Save them somewhere private. Settings are excluded.</Text>
            <Button disabled={busy} onPress={() => exportFile('json')}>Share JSON backup</Button>
            <Button disabled={busy} onPress={() => exportFile('csv')}>Export CSV</Button>
            <Button disabled={busy || expenses.length > 0} onPress={importFile}>Restore JSON backup</Button>
            <Text style={{ color: colors.textSec }}>Restore requires an empty history and matching currency.</Text>
          </Surface>
          <View style={styles.footer}>
            <Text style={[styles.version, { color: colors.textSec }]}>Expense Tracker v2.0</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingTop: 10, marginBottom: 10 },
  headerTitle: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  content: { paddingHorizontal: 18 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', marginTop: 15, marginBottom: 5 },
  sectionTitle: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2 },
  card: { borderRadius: 22, padding: 18, marginBottom: 8, borderWidth: 1, gap: 4 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  input: { fontSize: 16, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 12 },
  saveBtn: { borderRadius: 16, paddingVertical: 3 },
  addAppRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: 'transparent' },
  footer: { alignItems: 'center', marginTop: 20 },
  version: { fontSize: 12 }
});