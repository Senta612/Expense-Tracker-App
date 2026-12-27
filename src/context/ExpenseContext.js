import { yesterdayRange } from '../transactions';
import { createQueue, currencyCode, resolveCurrency, validateRows, splitMoney } from '../ledger';
import { Button, View, Text } from 'react-native';
import React, { createContext, useState, useEffect, useContext } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from '../localNotifications';

const ExpenseContext = createContext();

export const ExpenseProvider = ({ children }) => {
  // --- 1. THEME & COLORS ---
  const systemScheme = useColorScheme();
  const [themeMode, setThemeMode] = useState('system');

  const isDark = themeMode === 'system' ? systemScheme === 'dark' : themeMode === 'dark';

  const colors = isDark ? {
    background: '#0C1321',
    surface: '#161F30',
    text: '#F2F6FF',
    textSec: '#ABBAD1',
    primary: '#AFCBFF',
    action: '#315FCE',
    selected: '#233859',
    hero: '#19356B',
    accent: '#B8AAFF',
    success: '#56D9AB',
    error: '#FF8797',
    border: '#2A3950',
    inputBg: '#101A2A',
    chip: '#233044',
    icon: '#F2F6FF',
  } : {
    background: '#F3F6FC',
    surface: '#FFFFFF',
    text: '#14233E',
    textSec: '#52637D',
    primary: '#2456C4',
    action: '#2456C4',
    selected: '#E8F0FF',
    hero: '#204EB8',
    accent: '#6049B7',
    success: '#087956',
    error: '#C33250',
    border: '#DFE6F1',
    inputBg: '#F6F8FD',
    chip: '#EDF2FA',
    icon: '#14233E',
  };

  // --- 2. CORE DATA STATE ---
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const ledger = React.useRef([]);
  const enqueue = React.useRef(createQueue()).current;
  const [expenses, setExpenses] = useState([]);
  const [username, setUsername] = useState('User');
  const [currency, setCurrency] = useState('₹');

  const [budget, setBudget] = useState('0');
  const [budgetPeriod, setBudgetPeriod] = useState('Monthly');
  const [isFirstLaunch, setIsFirstLaunch] = useState(false);

  // --- 3. UI STATE ---
  const [alertConfig, setAlertConfig] = useState({ visible: false, title: '', msg: '', buttons: [] });
  const [updateAvailable, setUpdateAvailable] = useState(null);

  // --- 4. LISTS STATE ---
  const [categories, setCategories] = useState(['Food', 'Travel', 'Bills', 'Shopping', 'Health', 'Other']);
  const [paymentModes, setPaymentModes] = useState(['UPI', 'Cash', 'Card']);
  const [upiApps, setUpiApps] = useState(['GPay', 'PhonePe', 'Paytm']);

  // --- 5. INITIAL LOAD ---
  useEffect(() => {
    loadData();
    checkForUpdate();
  }, []);

  const loadData = async () => {
    try {
      const hasSeenTutorial = await AsyncStorage.getItem('hasSeenTutorial');
      if (!hasSeenTutorial) setIsFirstLaunch(true);

      const storedExpenses = await AsyncStorage.getItem('expenses');


      const storedName = await AsyncStorage.getItem('username');
      if (storedName) setUsername(storedName);

      const storedCurrency = await AsyncStorage.getItem('currency');
      const savedRows = JSON.parse(storedExpenses ?? '[]');
      const symbol = resolveCurrency(storedCurrency, savedRows);
      setCurrency(symbol);
      const rows = savedRows.map(row => ({
        ...row, id: String(row.id ?? ''), amount: Number(row.amount),
        type: row.type || 'expense', currencyCode: row.currencyCode ?? currencyCode(symbol)
      }));
      ledger.current = validateRows(rows, currencyCode(symbol));
      setExpenses(rows);

      const storedBudget = await AsyncStorage.getItem('budget');
      if (storedBudget) setBudget(storedBudget);

      const storedPeriod = await AsyncStorage.getItem('budgetPeriod');
      if (storedPeriod) setBudgetPeriod(storedPeriod);

      const storedTheme = await AsyncStorage.getItem('themeMode');
      if (storedTheme) setThemeMode(storedTheme);

      const storedCats = await AsyncStorage.getItem('categories');
      if (storedCats) setCategories(JSON.parse(storedCats));

      const storedModes = await AsyncStorage.getItem('paymentModes');
      if (storedModes) setPaymentModes(JSON.parse(storedModes));

      const storedUpi = await AsyncStorage.getItem('upiApps');
      if (storedUpi) setUpiApps(JSON.parse(storedUpi));
      setReady(true);

    } catch (e) {
      setFailed(true);
      return;
    }
    // Request notification permissions so budget alerts can be delivered
    try {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') {
        await Notifications.requestPermissionsAsync();
      }
    } catch (e) {
      console.warn('Notification permission request failed', e.message);
    }
  };

  const completeTutorial = async () => {
    setIsFirstLaunch(false);
    await AsyncStorage.setItem('hasSeenTutorial', 'true');
  };

  const CURRENT_APP_VERSION = "1.0.0";
  const UPDATE_API_URL = "https://raw.githubusercontent.com/YOUR_GITHUB_USER/YOUR_REPO/main/version.json";

  const checkForUpdate = async () => {
    try {
      if (UPDATE_API_URL.includes("YOUR_GITHUB_USER")) return;
      const response = await fetch(UPDATE_API_URL);
      const data = await response.json();
      if (data.version !== CURRENT_APP_VERSION) setUpdateAvailable(data);
    } catch (e) {
      console.log("Update check failed", e);
    }
  };

  const checkBudgetAndNotify = async (updatedExpenses) => {
    const sourceExpenses = Array.isArray(updatedExpenses) ? updatedExpenses : expenses;
    const baseBudget = parseFloat(budget) || 0;
    if (baseBudget <= 0) return;

    const now = new Date();
    let cutoff = new Date();

    if (budgetPeriod === 'Weekly') {
      cutoff.setDate(now.getDate() - now.getDay());
      cutoff.setHours(0, 0, 0, 0);
    } else if (budgetPeriod === 'Monthly') {
      cutoff = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (budgetPeriod === 'Yearly') {
      cutoff = new Date(now.getFullYear(), 0, 1);
    } else {
      cutoff = new Date(0);
    }

    const currentPeriodItems = sourceExpenses.filter(e => new Date(e.date) >= cutoff);

    const spent = currentPeriodItems
      .filter(item => item.type === 'expense' || !item.type)
      .reduce((sum, item) => sum + parseFloat(item.amount), 0);

    const income = currentPeriodItems
      .filter(item => item.type === 'income')
      .reduce((sum, item) => sum + parseFloat(item.amount), 0);

    const totalLimit = baseBudget + income;
    const percentageUsed = (spent / totalLimit) * 100;

    try {
      if (spent > totalLimit) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: "⚠️ Budget Exceeded!",
            body: `You have spent ${currency}${spent.toLocaleString(undefined)}, which is over your ${budgetPeriod} limit of ${currency}${totalLimit.toLocaleString(undefined)}.`,
            sound: true,
            priority: Notifications.AndroidNotificationPriority.HIGH,
          },
          trigger: null,
        });
      }
      else if (percentageUsed >= 90) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: "🔔 Nearing Budget Limit",
            body: `Careful! You have used ${percentageUsed.toFixed(0)}% of your ${budgetPeriod} limit.`,
            sound: true,
          },
          trigger: null,
        });
      }
    } catch (e) {
      console.warn('Budget notification skipped (Expo Go limitation):', e.message);
    }
  };

  // --- 7. ACTIONS (CRUD) ---
  const commit = (transform, notify = false) => enqueue(async () => {
    const code = currencyCode(currency);
    const next = validateRows(transform(ledger.current, code), code);
    await AsyncStorage.setItem('expenses', JSON.stringify(next));
    ledger.current = next;
    setExpenses(next);
    if (notify) checkBudgetAndNotify(next);
  });

  const addMultipleExpenses = rows => commit((previous, code) => {
    const entries = rows.map(row => {
      if (!row.currencyCode) splitMoney(row.amount, 1, code);
      return { ...row, type: row.type || 'expense', currencyCode: row.currencyCode ?? code };
    });
    return [...entries, ...previous];
  }, rows.some(row => row.type !== 'income'));

  const addExpense = row => addMultipleExpenses([row]);
  const deleteExpense = id => {
    const ids = new Set(Array.isArray(id) ? id : [id]);
    return commit(rows => rows.filter(row => !ids.has(row.id)));
  };

  const editExpense = entry => commit((rows, code) => {
    const index = rows.findIndex(row => row.id === entry.id);
    if (index < 0) throw new Error('Transaction missing');
    if (entry.amount !== rows[index].amount) splitMoney(entry.amount, 1, code);
    return rows.map(row => row.id === entry.id ? { ...row, ...entry } : row);
  }, entry.type !== 'income');

  const restoreTransactions = rows => commit(previous => {
    if (previous.length) throw new Error('Ledger must be empty');
    return rows;
  });

  const clearAllData = async () => {
    await commit(() => []);
  };

  const updateTheme = async (mode) => { setThemeMode(mode); await AsyncStorage.setItem('themeMode', mode); };
  const updateCurrency = symbol => enqueue(async () => {
    if (ledger.current.length || !currencyCode(symbol)) throw new Error('Currency locked');
    await AsyncStorage.setItem('currency', symbol);
    setCurrency(symbol);
  });
  const updateUsername = async (name) => { setUsername(name); await AsyncStorage.setItem('username', name); };
  const updateBudget = async (amount) => { setBudget(amount); await AsyncStorage.setItem('budget', amount); };

  const updateBudgetConfig = async (amount, period) => {
    setBudget(amount);
    setBudgetPeriod(period);
    await AsyncStorage.setItem('budget', amount);
    await AsyncStorage.setItem('budgetPeriod', period);
    // Immediately evaluate budget against current expenses
    try {
      checkBudgetAndNotify(expenses);
    } catch (e) {
      console.warn('Budget check after update failed', e.message);
    }
  };

  // --- 9. LIST MANAGEMENT ---
  const addCategory = async (cat) => { if (!categories.includes(cat)) { const u = [...categories, cat]; setCategories(u); await AsyncStorage.setItem('categories', JSON.stringify(u)); } };
  const removeCategory = async (cat) => { const u = categories.filter(c => c !== cat); setCategories(u); await AsyncStorage.setItem('categories', JSON.stringify(u)); };
  const addPaymentMode = async (m) => { if (!paymentModes.includes(m)) { const u = [...paymentModes, m]; setPaymentModes(u); await AsyncStorage.setItem('paymentModes', JSON.stringify(u)); } };
  const removePaymentMode = async (m) => { const u = paymentModes.filter(x => x !== m); setPaymentModes(u); await AsyncStorage.setItem('paymentModes', JSON.stringify(u)); };
  const addUpiApp = async (a) => { if (!upiApps.includes(a)) { const u = [...upiApps, a]; setUpiApps(u); await AsyncStorage.setItem('upiApps', JSON.stringify(u)); } };
  const removeUpiApp = async (a) => { const u = upiApps.filter(x => x !== a); setUpiApps(u); await AsyncStorage.setItem('upiApps', JSON.stringify(u)); };

  const showAlert = (title, msg, action = null, options = {}) => {
    const buttons = Array.isArray(action) ? action : action
      ? [{ text: 'Cancel', style: 'cancel' }, { text: options.label || 'Confirm', onPress: action, style: options.destructive ? 'destructive' : 'default' }]
      : [{ text: 'OK' }];
    setAlertConfig({ visible: true, title, msg, buttons });
  };
  const closeAlert = () => setAlertConfig({ visible: false, title: '', msg: '', buttons: [] });

  // --- 10. HELPERS & MATH ---
  const getFilteredExpenses = (timeRange) => {
    if (!timeRange || timeRange === 'All') return expenses;

    const now = new Date();
    let start = new Date();
    let end = new Date();

    if (timeRange === 'Yesterday') {
      const range = yesterdayRange(now);
      return expenses.filter(item => {
        const date = new Date(item.date);
        return date >= range.start && date < range.end;
      });
    }

    if (timeRange === 'Today' || timeRange === 'Day') {
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
    } else if (timeRange === 'Week' || timeRange === '7 Days') {
      // Gets the exact current Calendar Week (Monday to Sunday)
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      start = new Date(now.setDate(diff));
      start.setHours(0, 0, 0, 0);

      end = new Date(start);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);
    } else if (timeRange === 'Month' || timeRange === '30 Days') {
      // ✨ FIX: Current Calendar Month (1st to the exact last day of the month)
      // This ensures future split days are included!
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    } else if (timeRange === 'Year') {
      // Current Calendar Year
      start = new Date(now.getFullYear(), 0, 1);
      end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
    }

    return expenses.filter(e => {
      const d = new Date(e.date);
      return d >= start && d <= end;
    });
  };

  const getBalanceData = () => {
    const now = new Date();
    let start = new Date();
    let end = new Date();

    if (budgetPeriod === 'Weekly') {
      start.setDate(now.getDate() - now.getDay());
      start.setHours(0, 0, 0, 0);
      end = new Date(start);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);
    } else if (budgetPeriod === 'Monthly') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      // Gets the exact last millisecond of the current month
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    } else if (budgetPeriod === 'Yearly') {
      start = new Date(now.getFullYear(), 0, 1);
      end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
    } else {
      start = new Date(0);
      end = new Date(3000, 0, 1);
    }

    const currentPeriodItems = expenses.filter(e => {
      const d = new Date(e.date);
      // ✨ FIX: If you spread an expense into NEXT month, it won't affect THIS month's budget!
      return d >= start && d <= end;
    });

    const spentThisPeriod = currentPeriodItems
      .filter(item => item.type === 'expense' || !item.type)
      .reduce((sum, item) => sum + parseFloat(item.amount), 0);

    const incomeThisPeriod = currentPeriodItems
      .filter(item => item.type === 'income')
      .reduce((sum, item) => sum + parseFloat(item.amount), 0);

    const baseBudget = parseFloat(budget) || 0;
    const availableBalance = Number((baseBudget + incomeThisPeriod - spentThisPeriod).toFixed(2));

    return { spentThisPeriod, incomeThisPeriod, availableBalance, budgetPeriod, start, end };
  };

  const getTotalSpent = () => {
    return expenses
      .filter(item => item.type === 'expense' || !item.type)
      .reduce((sum, item) => sum + parseFloat(item.amount), 0);
  };

  if (!ready) return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Text>{failed ? 'Could not read saved data.' : 'Loading?'}</Text>
      {failed && <Button title="Retry" onPress={() => { setFailed(false); loadData(); }} />}
    </View>
  );

  return (
    <ExpenseContext.Provider value={{
      expenses, username, currency, budget, budgetPeriod,
      categories, paymentModes, upiApps,
      themeMode, isDark, colors,
      alertConfig, showAlert, closeAlert,
      updateAvailable, setUpdateAvailable,
      isFirstLaunch,

      updateUsername, updateCurrency, updateBudget, updateBudgetConfig, updateTheme,
      addExpense, addMultipleExpenses, deleteExpense, editExpense, clearAllData, restoreTransactions, // ✨ EXPORTED NEW FUNCTION
      addCategory, removeCategory, addPaymentMode, removePaymentMode, addUpiApp, removeUpiApp, completeTutorial,

      getFilteredExpenses, getTotalSpent, getBalanceData
    }}>
      {children}
    </ExpenseContext.Provider>
  );
};

export const useExpenses = () => useContext(ExpenseContext);