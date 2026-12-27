import React from 'react';
import { Modal, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Button, Icon, Text } from 'react-native-paper';
import { useExpenses } from '../context/ExpenseContext';

export default function CustomAlert() {
  const { alertConfig, closeAlert, colors } = useExpenses();
  const { visible, title, msg, buttons } = alertConfig;
  const { width, fontScale } = useWindowDimensions();
  if (!visible) return null;

  const destructive = buttons.some(button => button.style === 'destructive');
  const stacked = buttons.length > 2 || width < 360 || fontScale > 1.2 ||
    buttons.some(button => button.text.length > 10);
  const icon = destructive ? 'trash-can-outline' : buttons.length > 1
    ? 'help-circle-outline' : 'information-outline';

  return (
    <Modal transparent animationType="fade" visible onRequestClose={closeAlert}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ScrollView bounces={false} contentContainerStyle={styles.content}>
            <View style={[styles.icon, { backgroundColor: destructive ? colors.error + '18' : colors.selected }]}>
              <Icon source={icon} size={30} color={destructive ? colors.error : colors.primary} />
            </View>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{title}</Text>
            <Text style={[styles.message, { color: colors.textSec }]}>{msg}</Text>
            <View style={[styles.actions, stacked && styles.stacked]}>
              {buttons.map(button => {
                const cancel = button.style === 'cancel';
                const danger = button.style === 'destructive';
                return (
                  <Button
                    key={button.text}
                    mode={cancel ? 'text' : 'contained'}
                    buttonColor={cancel ? colors.chip : danger ? '#BD2947' : colors.action}
                    textColor={cancel ? colors.text : '#FFFFFF'}
                    style={[styles.button, !stacked && styles.inline]}
                    contentStyle={styles.buttonContent}
                    labelStyle={styles.label}
                    onPress={() => {
                      closeAlert();
                      button.onPress?.();
                    }}
                  >
                    {button.text}
                  </Button>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    backgroundColor: 'rgba(7, 16, 36, 0.58)', padding: 20,
  },
  card: {
    width: '100%', maxWidth: 380, maxHeight: '90%',
    borderRadius: 28, borderWidth: 1, overflow: 'hidden',
  },
  content: { padding: 22, alignItems: 'center' },
  icon: { width: 60, height: 60, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 21, fontWeight: '800', textAlign: 'center', marginTop: 16 },
  message: { fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 8 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 24, width: '100%' },
  stacked: { flexDirection: 'column' },
  button: { borderRadius: 16 },
  inline: { flex: 1 },
  buttonContent: { minHeight: 48 },
  label: { marginHorizontal: 6, fontSize: 15, fontWeight: '700' },
});
