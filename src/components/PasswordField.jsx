import { useState } from 'react';
import Icon from './Icon';

export default function PasswordField({ id, label = 'Password', ...props }) {
  const [visible, setVisible] = useState(false);
  return <div className="password-field">
    <label htmlFor={id}>{label}</label>
    <div className="password-input">
      <input id={id} {...props} type={visible ? 'text' : 'password'} />
      <button type="button" className="icon-button password-toggle" aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`} aria-controls={id} aria-pressed={visible} onClick={() => setVisible(value => !value)}>
        <Icon name={visible ? 'eyeOff' : 'eye'} size={20} />
      </button>
    </div>
  </div>;
}
