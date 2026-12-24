import { Client, Events, GatewayIntentBits, type Interaction } from 'discord.js';
import { command, promptForCode, runSubmission, suggestLanguages } from './command.ts';
import { assertSandboxReady, SandboxBusyError } from './runner.ts';

const { DISCORD_TOKEN, DISCORD_GUILD_ID } = process.env;

if (!DISCORD_TOKEN) throw new Error('DISCORD_TOKEN is not set. Copy .env.example to .env.');

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
  allowedMentions: { parse: [] },
});

async function route(interaction: Interaction): Promise<void> {
  if (interaction.isAutocomplete()) await suggestLanguages(interaction);
  else if (interaction.isChatInputCommand()) await promptForCode(interaction);
  else if (interaction.isModalSubmit()) await runSubmission(interaction);
}

async function reportFailure(interaction: Interaction, error: unknown): Promise<void> {
  console.error(error);
  if (interaction.isRepliable() && interaction.deferred) {
    await interaction.editReply(
      error instanceof SandboxBusyError
        ? 'The sandbox is busy. Try again in a minute.'
        : 'The sandbox failed to run your code.',
    );
  }
}

client.once(Events.ClientReady, async (ready) => {
  const commands = [command.toJSON()];
  if (DISCORD_GUILD_ID) await ready.application.commands.set(commands, DISCORD_GUILD_ID);
  else await ready.application.commands.set(commands);
  console.log(`Logged in as ${ready.user.tag}`);
});

client.on(Events.Error, console.error);

client.on(Events.InteractionCreate, (interaction) => {
  route(interaction)
    .catch((error) => reportFailure(interaction, error))
    .catch(console.error);
});

await assertSandboxReady();
await client.login(DISCORD_TOKEN);
