const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const db = require('../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('tirar')
        .setDescription('[ADMIN] Remover fichas extras de um cargo')
        .addRoleOption(option =>
            option.setName('cargo')
                .setDescription('Cargo a remover')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const role = interaction.options.getRole('cargo');

        if (!db.config.bonusRoles[role.id]) {
            await interaction.reply({ 
                content: `O cargo **${role.name}** não está configurado para receber fichas extras.`, 
                flags: MessageFlags.Ephemeral 
            });
            return;
        }

        db.removeBonusRole(role.id);

        await interaction.reply({ 
            content: `Cargo **${role.name}** removido da lista de fichas extras.`, 
            flags: MessageFlags.Ephemeral 
        });
    }
};
