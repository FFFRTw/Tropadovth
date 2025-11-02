const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ajuda')
        .setDescription('Listar comandos disponíveis'),

    async execute(interaction) {
        const isAdmin = interaction.member.permissions.has(PermissionFlagsBits.Administrator);

        let response = '**Comandos Disponíveis**\n\n';

        response += '**Comandos Públicos:**\n';
        response += '`/inscrever` - Inscrever-se no sorteio\n';
        response += '`/verificar` - Verificar seu status de inscrição\n';
        response += '`/ajuda` - Mostrar esta mensagem\n';

        if (isAdmin) {
            response += '\n**Comandos Administrativos:**\n';
            response += '`/hashtag` - Definir a hashtag oficial do sorteio\n';
            response += '`/tag` - Configurar verificação de tag do servidor\n';
            response += '`/fichas` - Adicionar fichas extras para cargos\n';
            response += '`/tirar` - Remover fichas extras de cargos\n';
            response += '`/lista` - Listar todos os participantes\n';
            response += '`/exportar` - Exportar lista de participantes\n';
            response += '`/atualizar` - Atualizar fichas dos participantes\n';
            response += '`/estatisticas` - Ver estatísticas do sorteio\n';
            response += '`/limpar` - Limpar inscrições e mensagens\n';
            response += '`/remover` - Remover um participante\n';
            response += '`/blacklist` - Gerenciar lista de bloqueios\n';
            response += '`/vigiabot` - Controlar quem pode escrever no chat\n';
            response += '`/anunciar` - Enviar anúncio no canal\n';
        }

        await interaction.reply({ 
            content: response, 
            flags: MessageFlags.Ephemeral 
        });
    }
};
