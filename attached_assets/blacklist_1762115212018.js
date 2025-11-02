
const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const db = require('../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('blacklist')
        .setDescription('[ADMIN] Gerenciar blacklist')
        .addStringOption(option =>
            option.setName('acao')
                .setDescription('Ação a realizar')
                .setRequired(true)
                .addChoices(
                    { name: 'Banir', value: 'banir' },
                    { name: 'Desbanir', value: 'desbanir' },
                    { name: 'Lista', value: 'lista' }
                ))
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuário (para banir/desbanir)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('motivo')
                .setDescription('Motivo do banimento (obrigatório ao banir)')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const acao = interaction.options.getString('acao');
        const user = interaction.options.getUser('usuario');
        const motivo = interaction.options.getString('motivo');

        if (acao === 'lista') {
            if (db.blacklist.length === 0) {
                await interaction.reply({ 
                    content: '📋 **Lista de Banimentos:** Vazia\n\nNenhum usuário foi banido.', 
                    flags: MessageFlags.Ephemeral 
                });
                return;
            }

            let response = '📋 **Lista de Banimentos:**\n\n';
            db.blacklist.forEach(u => {
                const motivoBan = u.reason || 'Sem motivo especificado';
                const data = new Date(u.addedAt).toLocaleDateString('pt-BR');
                response += `• **${u.username}**\n  └ ID: ${u.userId}\n  └ Motivo: ${motivoBan}\n  └ Data: ${data}\n\n`;
            });

            await interaction.reply({ 
                content: response, 
                flags: MessageFlags.Ephemeral 
            });
            return;
        }

        if (!user) {
            await interaction.reply({ 
                content: '❌ Você precisa especificar um usuário para esta ação.', 
                flags: MessageFlags.Ephemeral 
            });
            return;
        }

        if (acao === 'banir') {
            if (!motivo || motivo.trim() === '') {
                await interaction.reply({ 
                    content: '❌ Você precisa especificar um motivo para banir o usuário.\n**Exemplo:** `/blacklist acao:banir usuario:@usuario motivo:Comportamento inadequado`', 
                    flags: MessageFlags.Ephemeral 
                });
                return;
            }

            if (db.isBlacklisted(user.id)) {
                await interaction.reply({ 
                    content: `${user.username} já está banido.`, 
                    flags: MessageFlags.Ephemeral 
                });
                return;
            }

            db.addToBlacklist(user.id, user.username, motivo);

            if (db.isRegistered(user.id)) {
                const participant = db.getParticipant(user.id);
                try {
                    const message = await interaction.channel.messages.fetch(participant.messageId);
                    await message.delete();
                } catch (error) {
                    console.error('Erro ao deletar mensagem:', error);
                }
                db.removeParticipant(user.id);
            }

            await interaction.reply({ 
                content: `🚫 **${user.username}** foi banido.\n**Motivo:** ${motivo}`, 
                flags: MessageFlags.Ephemeral 
            });

        } else if (acao === 'desbanir') {
            if (!db.isBlacklisted(user.id)) {
                await interaction.reply({ 
                    content: `${user.username} não está banido.`, 
                    flags: MessageFlags.Ephemeral 
                });
                return;
            }

            db.removeFromBlacklist(user.id);

            await interaction.reply({ 
                content: `✅ **${user.username}** foi desbanido e pode se inscrever novamente.`, 
                flags: MessageFlags.Ephemeral 
            });
        }
    }
};
