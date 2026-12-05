import { checkbox, markRequired } from './controls.js';

export function closeConfirmation() {
  document.querySelector('.confirmation-dialog[open]')?.close('cancel');
}

export function confirmAction({ title, description, details = [], acknowledgement, confirm, cancel = 'Kembali', destructive = false, focusTitle = false }) {
  closeConfirmation();
  const dialog = document.createElement('dialog');
  dialog.className = 'confirmation-dialog';
  dialog.dataset.slot = 'alert-dialog-content';
  dialog.setAttribute('role', 'alertdialog');
  dialog.setAttribute('aria-labelledby', 'confirmation-title');
  dialog.setAttribute('aria-describedby', 'confirmation-description');
  dialog.innerHTML = `
    <header data-slot="alert-dialog-header">
      <h2 id="confirmation-title" data-slot="alert-dialog-title"></h2>
      <p id="confirmation-description" data-slot="alert-dialog-description"></p>
    </header>
    <form method="dialog">
      <footer data-slot="alert-dialog-footer">
        <button type="button" data-slot="button" data-variant="outline" autofocus></button>
        <button value="confirm" data-slot="button"></button>
      </footer>
    </form>`;
  const heading = dialog.querySelector('h2');
  heading.textContent = title;
  dialog.querySelector('p').textContent = description;
  const form = dialog.querySelector('form');
  const footer = form.querySelector('footer');
  const [back, submit] = footer.querySelectorAll('button');
  if (focusTitle) {
    back.removeAttribute('autofocus');
    heading.tabIndex = -1;
    heading.setAttribute('autofocus', '');
  }
  back.textContent = cancel;
  back.addEventListener('click', () => dialog.close('cancel'));
  submit.textContent = confirm;
  submit.dataset.variant = destructive ? 'destructive' : 'default';
  if (details.length) {
    const list = document.createElement('dl');
    list.className = 'confirmation-details';
    list.dataset.slot = 'alert-dialog-body';
    for (const [label, value] of details) {
      const row = document.createElement('div');
      const name = document.createElement('dt');
      const content = document.createElement('dd');
      name.textContent = label;
      content.append(value);
      row.append(name, content);
      list.append(row);
    }
    form.prepend(list);
  }
  if (acknowledgement) {
    const field = document.createElement('label');
    field.className = 'confirmation-acknowledgement';
    field.dataset.slot = 'field';
    field.dataset.orientation = 'horizontal';
    const { control, input } = checkbox({ required: true });
    const label = document.createElement('span');
    label.dataset.slot = 'field-label';
    label.textContent = acknowledgement;
    markRequired(label);
    field.append(control, label);
    footer.before(field);
    submit.disabled = true;
    input.addEventListener('change', () => { submit.disabled = !input.checked; });
  }
  document.body.append(dialog);
  return new Promise(resolve => {
    dialog.addEventListener('close', () => {
      const accepted = dialog.returnValue === 'confirm';
      dialog.remove();
      resolve(accepted);
    }, { once: true });
    dialog.showModal();
  });
}
