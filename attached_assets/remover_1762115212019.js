const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const db = require('../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('remover')
        .setDescription('[ADMIN] Remover um participante')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuário a remover')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const user = interaction.options.getUser('usuario');
        const userId = user.id;

        if (!db.isRegistered(userId)) {
            await interaction.reply({ 
                content: `${user.username} não está inscrito.`, 
                flags: MessageFlags.Ephemeral 
            });
            return;
        }

        const participant = db.getParticipant(userId);

        try {
            const message = await interaction.channel.messages.fetch(participant.messageId);
            await message.delete();
        } catch (error) {
            console.error('Erro ao deletar mensagem:', error);
        }

        db.removeParticipant(userId);

        await interaction.reply({ 
            content: `${user.username} foi removido do sorteio.`, 
            flags: MessageFlags.Ephemeral 
        });
    }
};
