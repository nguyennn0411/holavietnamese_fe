import { Children, Fragment, isValidElement } from 'react';
import { HolaSelect } from './HolaSelect';

function textOf(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement(node)) return textOf(node.props.children);
  return '';
}

function collectOptions(children, list = []) {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === Fragment) {
      collectOptions(child.props.children, list);
      return;
    }
    if (child.type === 'option') {
      const label = textOf(child.props.children);
      list.push({ value: child.props.value ?? label, label });
    }
  });
  return list;
}

/**
 * Drop-in replacement for a native <select> with <option> children, rendered as the themed
 * HolaSelect dropdown. onChange receives a select-like event ({ target: { value } }) so call sites
 * written for <select> keep working.
 */
export function HolaNativeSelect({
  value,
  onChange,
  children,
  disabled = false,
  id,
  name,
  required,
  fullWidth = true,
  minWidth = '200px',
  align = 'left',
  placeholder,
  className = '',
  'aria-label': ariaLabel,
}) {
  const options = collectOptions(children);
  const emptyOption = options.find((option) => option.value === '');
  return (
    <>
      <HolaSelect
        value={value ?? ''}
        onChange={(next) => onChange?.({ target: { value: String(next), name } })}
        options={options}
        placeholder={placeholder || emptyOption?.label || ''}
        ariaLabel={ariaLabel}
        disabled={disabled}
        fullWidth={fullWidth}
        minWidth={minWidth}
        align={align}
        className={`hola-native-select ${className}`.trim()}
        triggerClassName={id ? `hola-native-select-${id}` : ''}
      />
      {(name || required) && (
        <input type="hidden" id={id} name={name} value={value ?? ''} required={required} />
      )}
    </>
  );
}

export default HolaNativeSelect;
