const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const db = require('../database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('fichas')
        .setDescription('[ADMIN] Adicionar fichas extras para um cargo')
        .addRoleOption(option =>
            option.setName('cargo')
                .setDescription('Cargo que receberá ficha extra')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('quantidade')
                .setDescription('Quantidade de fichas extras (padrão: 1)')
                .setRequired(false)
                .setMinValue(1)
                .setMaxValue(10))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const role = interaction.options.getRole('cargo');
        const quantidade = interaction.options.getInteger('quantidade') || 1;

        if (db.config.bonusRoles[role.id]) {
            await interaction.reply({ 
                content: `O cargo **${role.name}** já está configurado para receber fichas extras. Use \`/tirar\` para remover primeiro.`, 
                flags: MessageFlags.Ephemeral 
            });
            return;
        }

        db.addBonusRole(role.id, role.name, quantidade);

        await interaction.reply({ 
            content: `✅ Cargo **${role.name}** configurado! Membros com este cargo ganharão **+${quantidade} ficha${quantidade > 1 ? 's' : ''}**.`, 
            flags: MessageFlags.Ephemeral 
        });
    }
};
