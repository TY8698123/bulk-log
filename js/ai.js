// Asks the AI behind the person's own Google script what is in a food. Only the
// typed words are sent. The AI key stays in that script and never reaches here.
import { ask } from './sheet.js';
import { aiFoods } from './logic.js';

// setup: 'sheet' when no script is linked, 'script' when it needs the AI part.
export async function estimate(q) {
  const { out, error } = await ask({ ask: q.slice(0, 300) });
  if (error === 'none') return { setup: 'sheet', error: 'AI lookup runs through your own Google script, which isn\'t connected in this copy of the app.' };
  if (error) return { error };
  const said = String(out?.message || '').slice(0, 200);
  if (out?.ok !== true) return /^(Unexpected data|No AI key)/.test(said) ? { setup: 'script', error: said.startsWith('No') ? 'Your Google script has no AI key yet.' : 'Your Google script needs the AI update.' } : { error: said || 'The AI could not answer. Try again.' };
  const items = aiFoods(out), note = typeof out.note === 'string' ? out.note.trim().slice(0, 240) : '';
  return items.length ? { items, note } : { error: note || "I couldn't tell what food that is. Try describing it another way." };
}
