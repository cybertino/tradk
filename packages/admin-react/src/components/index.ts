import { Button } from './Button.js';
import { Checkbox } from './Checkbox.js';
import { ConfirmButton } from './ConfirmButton.js';
import { ErrorMessage } from './ErrorMessage.js';
import { HeaderActions } from './HeaderActions.js';
import { HeaderButton } from './HeaderButton.js';
import { Layout } from './Layout.js';
import { MarkdownInput } from './MarkdownInput.js';
import { MoneyInput } from './MoneyInput.js';
import { NavPanel } from './NavPanel.js';
import { PageTitle } from './PageTitle.js';
import { Select } from './Select.js';
import { Switch } from './Switch.js';
import { TextInput } from './TextInput.js';

/** The components any admin has, for `defineComponents()`. */
export const baseSlots = {
  Button,
  Checkbox,
  ConfirmButton,
  ErrorMessage,
  HeaderActions,
  HeaderButton,
  Layout,
  MarkdownInput,
  MoneyInput,
  NavPanel,
  PageTitle,
  Select,
  Switch,
  TextInput,
};

export { DefaultButton, Button, type ButtonProps } from './Button.js';
export { DefaultCheckbox, Checkbox, type CheckboxProps } from './Checkbox.js';
export {
  DefaultConfirmButton,
  ConfirmButton,
  type ConfirmButtonProps,
} from './ConfirmButton.js';
export { Dialog, DialogActions, type DialogProps } from './Dialog.js';
export {
  DefaultErrorMessage,
  ErrorMessage,
  type ErrorMessageProps,
} from './ErrorMessage.js';
export { DefaultHeaderActions, HeaderActions } from './HeaderActions.js';
export {
  DefaultHeaderButton,
  HeaderButton,
  type HeaderButtonProps,
} from './HeaderButton.js';
export { DefaultLayout, Layout, type LayoutProps } from './Layout.js';
export {
  DefaultMarkdownInput,
  MarkdownInput,
  type MarkdownInputProps,
} from './MarkdownInput.js';
export {
  DefaultMoneyInput,
  MoneyInput,
  type MoneyInputProps,
} from './MoneyInput.js';
export { DefaultNavPanel, NavPanel, type NavPanelProps } from './NavPanel.js';
export { PageActions } from './PageActions.js';
export {
  DefaultPageTitle,
  PageTitle,
  type PageTitleProps,
} from './PageTitle.js';
export { DefaultSelect, Select, type SelectProps } from './Select.js';
export {
  SidePanel,
  SidePanelActions,
  type SidePanelActionsProps,
  SidePanelGroup,
  type SidePanelGroupProps,
  SidePanelTrigger,
  SidePanelView,
  type SidePanelViewProps,
} from './SidePanel.js';
export {
  SidePanelFlyout,
  type SidePanelFlyoutProps,
} from './SidePanelFlyout.js';
export {
  SidePanelFilters,
  type SidePanelFiltersProps,
} from './SidePanelFilters.js';
export { SidePanelItem, type SidePanelItemProps } from './SidePanelItem.js';
export {
  SidePanelFooter,
  SidePanelSubView,
  type SidePanelSubViewProps,
} from './SidePanelSubView.js';
export {
  Sortable,
  SortableItem,
  type SortableItemProps,
  type SortableProps,
} from './Sortable.js';
export { DefaultSwitch, Switch, type SwitchProps } from './Switch.js';
export {
  DefaultTextInput,
  TextInput,
  type TextInputProps,
} from './TextInput.js';
export { ListPage, type ListFilter, type ListPageProps } from './ListPage.js';
export { ListResults, ListRows, type ListResultsProps } from './ListResults.js';
export { RowLink, type RowLinkProps } from './RowLink.js';
export { SearchInput, type SearchInputProps } from './SearchInput.js';
export {
  DeliveryStatus,
  type DeliveryStatusProps,
  type FailedAttempt,
} from './DeliveryStatus.js';
