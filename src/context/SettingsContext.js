import React, { createContext, useContext, useState, useEffect } from 'react';

const SettingsContext = createContext({});

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState({
    company_name: 'Kortahun United',
    currency: 'SLE',
    currency_symbol: 'SLE',
  });

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    if (window.api) {
      const s = await window.api.getSettings();
      setSettings(s || {});
    }
  };

  const updateSetting = async (key, value) => {
    await window.api.setSetting({ key, value });
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const updateSettings = async (data) => {
    await window.api.setSettingsBulk(data);
    setSettings(prev => ({ ...prev, ...data }));
  };

  const fmt = (amount) => {
    const sym = settings.currency || 'SLE';
    return `${sym} ${Number(amount || 0).toLocaleString(undefined, { // Changed minimumFractionDigits to 0
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSetting, updateSettings, reloadSettings: loadSettings, fmt }}>
      {children}
    </SettingsContext.Provider>
  );
}

export const useSettings = () => useContext(SettingsContext);
