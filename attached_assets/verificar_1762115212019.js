const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const db = require('../database');
const { formatTicketsList, getTotalTickets } = require('../utils');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('verificar')
        .setDescription('Verificar seu status de inscrição'),

    async execute(interaction) {
        const userId = interaction.user.id;

        if (!db.isRegistered(userId)) {
            await interaction.reply({ 
                content: 'Você não está inscrito no sorteio.', 
                flags: MessageFlags.Ephemeral 
            });
            return;
        }

        const participant = db.getParticipant(userId);
        const totalTickets = getTotalTickets(participant.tickets);
        const ticketsList = formatTicketsList(participant.tickets);

        let response = `**Status da Inscrição**\n\n`;
        response += `Nome: ${participant.fullName}\n`;
        response += `Total de fichas: ${totalTickets}\n\n`;
        response += `**Fichas obtidas:**\n`;
        ticketsList.forEach(ticket => {
            response += `• ${ticket}\n`;
        });

        await interaction.reply({ 
            content: response, 
            flags: MessageFlags.Ephemeral 
        });
    }
};
