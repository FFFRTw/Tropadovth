const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const db = require('../database');
const { calculateTickets } = require('../utils');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('atualizar')
        .setDescription('[ADMIN] Atualizar fichas de todos os participantes')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const participants = db.getAllParticipants();
        let updated = 0;

        for (const participant of participants) {
            try {
                const member = await interaction.guild.members.fetch(participant.userId);
                const newTickets = calculateTickets(
                    member,
                    db.config.bonusRoles,
                    db.config.tagEnabled,
                    db.config.serverTag,
                    db.config.tagQuantity || 1
                );

                db.updateTickets(participant.userId, newTickets);
                updated++;
            } catch (error) {
                console.error(`Erro ao atualizar participante ${participant.userId}:`, error);
            }
        }

        await interaction.editReply({ 
            content: `Fichas atualizadas para ${updated} participante(s).` 
        });
    }
};
