const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('anunciar')
        .setDescription('[ADMIN] Enviar anúncio no canal')
        .addStringOption(option =>
            option.setName('mensagem')
                .setDescription('Texto do anúncio')
                .setRequired(true))
        .addBooleanOption(option =>
            option.setName('embed')
                .setDescription('Enviar como embed estilizado')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('titulo')
                .setDescription('Título do embed (se usar embed)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('cor')
                .setDescription('Cor do embed em hexadecimal (ex: #FF0000)')
                .setRequired(false))
        .addAttachmentOption(option =>
            option.setName('imagem')
                .setDescription('Imagem ou vídeo para anexar')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const mensagem = interaction.options.getString('mensagem');
        const useEmbed = interaction.options.getBoolean('embed') || false;
        const titulo = interaction.options.getString('titulo');
        const cor = interaction.options.getString('cor');
        const anexo = interaction.options.getAttachment('imagem');

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            if (useEmbed) {
                const embed = new EmbedBuilder()
                    .setDescription(mensagem);

                if (titulo) embed.setTitle(titulo);
                if (cor) {
                    const colorHex = cor.startsWith('#') ? cor.substring(1) : cor;
                    embed.setColor(parseInt(colorHex, 16));
                }
                if (anexo) {
                    if (anexo.contentType?.startsWith('image/')) {
                        embed.setImage(anexo.url);
                    }
                }

                await interaction.channel.send({ embeds: [embed] });
            } else {
                const content = { content: mensagem };
                if (anexo) {
                    content.files = [anexo];
                }
                await interaction.channel.send(content);
            }

            await interaction.editReply({ 
                content: 'Anúncio enviado com sucesso!' 
            });

        } catch (error) {
            console.error('Erro ao enviar anúncio:', error);
            await interaction.editReply({ 
                content: 'Erro ao enviar o anúncio.' 
            });
        }
    }
};
