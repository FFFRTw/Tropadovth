const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const db = require('../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('estatisticas')
        .setDescription('[ADMIN] Ver estatísticas do sorteio')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const stats = db.getStatistics();

        let response = '**Estatísticas do Sorteio**\n\n';
        response += `Total de inscritos: ${stats.totalParticipants}\n`;
        response += `Total de fichas: ${stats.totalTickets}\n\n`;

        if (Object.keys(stats.ticketsByRole).length > 0) {
            response += '**Fichas por cargo:**\n';
            for (const [roleName, count] of Object.entries(stats.ticketsByRole)) {
                response += `• ${roleName}: ${count} participante(s)\n`;
            }
            response += '\n';
        }

        if (stats.ticketsByTag > 0) {
            response += `Participantes com TAG: ${stats.ticketsByTag}\n`;
        }

        await interaction.reply({ 
            content: response, 
            flags: MessageFlags.Ephemeral 
        });
    }
};
