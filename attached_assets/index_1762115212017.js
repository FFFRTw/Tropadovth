const { Client, GatewayIntentBits, Collection, Partials, MessageFlags, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.MessageContent
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction]
});

client.commands = new Collection();

const commandsPath = path.join(__dirname, 'commands');
if (!fs.existsSync(commandsPath)) {
    fs.mkdirSync(commandsPath);
}

const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    if ('data' in command && 'execute' in command) {
        client.commands.set(command.data.name, command);
    }
}

client.once('ready', () => {
    console.log('✅ Bot online e pronto para gerenciar inscrições!');
    console.log(`📝 Logado como ${client.user.tag}`);
    console.log(`🔧 ${client.commands.size} comandos carregados`);
    console.log(`📋 Comandos: ${Array.from(client.commands.keys()).join(', ')}`);
});

const db = require('./database');

client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    console.log(`🔔 Comando recebido: ${interaction.commandName} de ${interaction.user.tag}`);

    const command = client.commands.get(interaction.commandName);

    if (!command) {
        console.error(`❌ Comando não encontrado: ${interaction.commandName}`);
        return;
    }

    try {
        await command.execute(interaction);
        console.log(`✅ Comando ${interaction.commandName} executado com sucesso`);
    } catch (error) {
        console.error(`❌ Erro ao executar comando ${interaction.commandName}:`, error);
        const errorMessage = 'Ocorreu um erro ao executar este comando!';
        
        if (interaction.replied || interaction.deferred) {
            await interaction.followUp({ content: errorMessage, flags: MessageFlags.Ephemeral });
        } else {
            await interaction.reply({ content: errorMessage, flags: MessageFlags.Ephemeral });
        }
    }
});

const token = process.env.BOT_TOKEN;

if (!token) {
    console.error('❌ ERRO: Token do bot não encontrado!');
    console.error('Por favor, adicione a variável de ambiente BOT_TOKEN com o token do seu bot do Discord.');
    console.error('');
    console.error('Como obter o token:');
    console.error('1. Acesse https://discord.com/developers/applications');
    console.error('2. Selecione seu aplicativo (ou crie um novo)');
    console.error('3. Vá em "Bot" no menu lateral');
    console.error('4. Copie o token');
    process.exit(1);
}

client.login(token);
