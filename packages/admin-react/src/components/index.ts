import { Button } from './Button.js';
import { Checkbox } from './Checkbox.js';
import { ConfirmButton } from './ConfirmButton.js';
import { ErrorMessage } from './ErrorMessage.js';
import { Layout } from './Layout.js';
import { MoneyInput } from './MoneyInput.js';
import { NavPanel } from './NavPanel.js';
import { Select } from './Select.js';
import { TextInput } from './TextInput.js';

/** The components any admin has, for `defineComponents()`. */
export const baseSlots = {
  Button,
  Checkbox,
  ConfirmButton,
  ErrorMessage,
  Layout,
  MoneyInput,
  NavPanel,
  Select,
  TextInput,
};

export { DefaultButton, Button, type ButtonProps } from './Button.js';
export { DefaultCheckbox, Checkbox, type CheckboxProps } from './Checkbox.js';
export {
  DefaultConfirmButton,
  ConfirmButton,
  type ConfirmButtonProps,
} from './ConfirmButton.js';
export {
  DefaultErrorMessage,
  ErrorMessage,
  type ErrorMessageProps,
} from './ErrorMessage.js';
export { DefaultLayout, Layout, type LayoutProps } from './Layout.js';
export {
  DefaultMoneyInput,
  MoneyInput,
  type MoneyInputProps,
} from './MoneyInput.js';
export { DefaultNavPanel, NavPanel, type NavPanelProps } from './NavPanel.js';
export { DefaultSelect, Select, type SelectProps } from './Select.js';
export {
  DefaultTextInput,
  TextInput,
  type TextInputProps,
} from './TextInput.js';
