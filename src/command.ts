import {
  type AutocompleteInteraction,
  type ChatInputCommandInteraction,
  LabelBuilder,
  ModalBuilder,
  type ModalSubmitInteraction,
  SlashCommandBuilder,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { formatResult } from './format.ts';
import { type LanguageId, languages } from './languages.ts';
import { type RunResult, runCode } from './runner.ts';

export const command = new SlashCommandBuilder()
  .setName('run')
  .setDescription('Run code in a sandbox.')
  .addStringOption((option) =>
    option
      .setName('language')
      .setDescription('Language of your code.')
      .setRequired(true)
      .setAutocomplete(true),
  );

function isLanguage(value: string): value is LanguageId {
  return Object.hasOwn(languages, value);
}

export async function suggestLanguages(interaction: AutocompleteInteraction): Promise<void> {
  const query = interaction.options.getFocused().toLowerCase();
  const choices = Object.entries(languages)
    .filter(([id, { name }]) => `${id} ${name}`.toLowerCase().includes(query))
    .slice(0, 25)
    .map(([id, { name }]) => ({ name, value: id }));
  await interaction.respond(choices);
}

function textField(id: string, label: string, required: boolean): LabelBuilder {
  const input = new TextInputBuilder()
    .setCustomId(id)
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(required);
  return new LabelBuilder().setLabel(label).setTextInputComponent(input);
}

export async function promptForCode(interaction: ChatInputCommandInteraction): Promise<void> {
  const language = interaction.options.getString('language', true);
  if (!isLanguage(language)) {
    await interaction.reply({ content: 'Unsupported language.', flags: 'Ephemeral' });
    return;
  }
  const modal = new ModalBuilder()
    .setCustomId(language)
    .setTitle(`Run ${languages[language].name}`)
    .addLabelComponents(
      textField('code', 'Code', true),
      textField('input', 'Input (stdin)', false),
    );
  await interaction.showModal(modal);
}

const running = new Set<string>();

function logRun(language: LanguageId, { compile, run }: RunResult, startedAt: number): void {
  const totalMs = Math.round(performance.now() - startedAt);
  console.log(JSON.stringify({ language, compileMs: compile?.ms, runMs: run?.ms, totalMs }));
}

async function execute(interaction: ModalSubmitInteraction, language: LanguageId): Promise<void> {
  const code = interaction.fields.getTextInputValue('code');
  const input = interaction.fields.getTextInputValue('input');
  await interaction.deferReply();
  const startedAt = performance.now();
  const result = await runCode(language, code, input);
  logRun(language, result, startedAt);
  await interaction.editReply(formatResult(languages[language].name, code, result));
}

export async function runSubmission(interaction: ModalSubmitInteraction): Promise<void> {
  const language = interaction.customId;
  if (!isLanguage(language)) return;
  const userId = interaction.user.id;
  if (running.has(userId)) {
    await interaction.reply({ content: 'Your last run is still going.', flags: 'Ephemeral' });
    return;
  }
  running.add(userId);
  try {
    await execute(interaction, language);
  } finally {
    running.delete(userId);
  }
}
