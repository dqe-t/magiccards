import { ConfigManager } from './config_manager.js';
import { FailFast } from './fail_fast.js';
import { UIWidgets } from './ui_widgets.js';

export class ProfileRenameDialog {
  constructor(domNodes = null) {
    this.isDialogOpen = false;
    this.callback = null;

    // Bind either to live DOM modal elements or lightweight in-memory nodes for unit tests
    const overlay =
      domNodes?.overlay ??
      (typeof document !== 'undefined' ? document.getElementById('rename-dialog-overlay') : null);
    const titleEl =
      domNodes?.titleEl ??
      (typeof document !== 'undefined' ? document.getElementById('rename-dialog-title') : null);
    const inputEl =
      domNodes?.inputEl ??
      (typeof document !== 'undefined' ? document.getElementById('rename-dialog-input') : null);
    const errorEl =
      domNodes?.errorEl ??
      (typeof document !== 'undefined' ? document.getElementById('rename-dialog-error') : null);
    const okBtn =
      domNodes?.okBtn ??
      (typeof document !== 'undefined' ? document.getElementById('rename-btn-ok') : null);
    const cancelBtn =
      domNodes?.cancelBtn ??
      (typeof document !== 'undefined' ? document.getElementById('rename-btn-cancel') : null);

    this.overlay = overlay;
    this.titleLabel = {
      text: 'Renommer le profil',
      _el: titleEl,
    };
    this.lineEdit = {
      text: '',
      placeholderText: 'Nom du profil',
      _el: inputEl,
    };
    this.errLabel = {
      text: '',
      visible: false,
      _el: errorEl,
    };
    this.btnOk = {
      text: '',
      icon: UIWidgets.getIconTexture('CHECK', 26, '#ffffff'),
      _el: okBtn,
    };
    this.btnCancel = {
      text: '',
      icon: UIWidgets.getIconTexture('EXIT', 26, '#32323c'),
      _el: cancelBtn,
    };

    this._onInputHandler = () => {
      if (this.lineEdit._el) {
        this.lineEdit.text = this.lineEdit._el.value;
      }
    };
    this._onKeyDownHandler = (ev) => {
      if (!this.isDialogOpen) return;
      if (ev.key === 'Enter') {
        ev.preventDefault();
        ev.stopPropagation();
        this._onOkPressed();
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        this._onCancelPressed();
      }
    };
    this._onOkClickHandler = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      this._onOkPressed();
    };
    this._onCancelClickHandler = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      this._onCancelPressed();
    };

    this._attachListeners();
    this._syncToDom();
  }

  _attachListeners() {
    if (this.lineEdit._el) {
      this.lineEdit._el.addEventListener('input', this._onInputHandler);
      this.lineEdit._el.addEventListener('keydown', this._onKeyDownHandler);
    }
    if (this.btnOk._el) {
      this.btnOk._el.addEventListener('click', this._onOkClickHandler);
    }
    if (this.btnCancel._el) {
      this.btnCancel._el.addEventListener('click', this._onCancelClickHandler);
    }
  }

  destroy() {
    if (this.lineEdit._el) {
      this.lineEdit._el.removeEventListener('input', this._onInputHandler);
      this.lineEdit._el.removeEventListener('keydown', this._onKeyDownHandler);
    }
    if (this.btnOk._el) {
      this.btnOk._el.removeEventListener('click', this._onOkClickHandler);
    }
    if (this.btnCancel._el) {
      this.btnCancel._el.removeEventListener('click', this._onCancelClickHandler);
    }
    this.close();
  }

  _syncToDom() {
    if (this.overlay) {
      this.overlay.classList.toggle('hidden', !this.isDialogOpen);
    }
    if (this.titleLabel._el) {
      this.titleLabel._el.textContent = this.titleLabel.text;
    }
    if (this.lineEdit._el) {
      this.lineEdit._el.placeholder = this.lineEdit.placeholderText;
      if (this.lineEdit._el.value !== this.lineEdit.text) {
        this.lineEdit._el.value = this.lineEdit.text;
      }
    }
    if (this.errLabel._el) {
      this.errLabel._el.textContent = this.errLabel.text;
      this.errLabel._el.classList.toggle('hidden', !this.errLabel.visible);
    }
  }

  isOpen() {
    return this.isDialogOpen;
  }

  open(initialName, onConfirm) {
    if (typeof onConfirm !== 'function') {
      FailFast.fail('CRITICAL: on_confirm must be a valid Callable.');
      return;
    }

    const isFr = ConfigManager.isSystemFrench();
    this.titleLabel.text = isFr ? 'Renommer le profil' : 'Rename profile';
    this.lineEdit.placeholderText = isFr ? 'Nom du profil' : 'Profile name';
    this.callback = onConfirm;
    this.lineEdit.text = String(initialName ?? '');
    this.errLabel.text = '';
    this.errLabel.visible = false;
    this.isDialogOpen = true;
    this._syncToDom();

    if (this.lineEdit._el) {
      try {
        this.lineEdit._el.focus();
        this.lineEdit._el.select();
      } catch {
        // Ignore focus errors in headless tests
      }
    }
  }

  close() {
    this.isDialogOpen = false;
    this._syncToDom();
    if (this.lineEdit._el) {
      try {
        this.lineEdit._el.blur();
      } catch {
        // Ignore
      }
    }
  }

  setInputText(value) {
    this.lineEdit.text = String(value ?? '');
    if (this.lineEdit._el) {
      this.lineEdit._el.value = this.lineEdit.text;
    }
  }

  _onOkPressed() {
    if (this.lineEdit._el && this.lineEdit._el.value !== undefined) {
      // Sync DOM input value if changed externally, while preserving direct property edits in unit tests
      if (this.isDialogOpen && document?.activeElement === this.lineEdit._el) {
        this.lineEdit.text = this.lineEdit._el.value;
      }
    }
    const trimmed = String(this.lineEdit.text ?? '').trim();
    if (trimmed.length === 0) {
      const isFr = ConfigManager.isSystemFrench();
      this.errLabel.text = isFr ? 'Le nom ne peut pas être vide !' : 'Name cannot be empty!';
      this.errLabel.visible = true;
      this._syncToDom();
      return;
    }

    const cb = this.callback;
    this.close();
    if (typeof cb === 'function') {
      cb(trimmed);
    }
  }

  _onCancelPressed() {
    this.close();
  }
}
