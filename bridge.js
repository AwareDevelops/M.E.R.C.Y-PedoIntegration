import { enablePedoIntegration, disablePedoIntegration, checkMercyIntegration } from '../../../../../shared/integrationManager.js';
import { EmbedBuilder } from 'discord.js';

/**
 * Bridge between M.E.R.C.Y Integration System and Pedo Protection
 * This handles the communication between the GitHub-based integration and the existing pedo-bot
 */
class PedoIntegrationBridge {
    constructor() {
        this.integrationId = 'github_mercy-security_pedo-protection-integration';
        this.name = 'Pedo Protection Integration';
        this.activeGuilds = new Map(); // guildId -> integration instance
    }

    /**
     * Handle integration installation
     */
    async install(guildId, installedBy, config = {}) {
        try {
            // Enable in the integration settings database
            await enablePedoIntegration(guildId, installedBy);
            
            // Create default configuration
            const defaultConfig = {
                monitoring: {
                    enabled: true,
                    confidence_threshold: 0.7,
                    auto_ban_threshold: 0.9,
                    scan_history_days: 30
                },
                notifications: {
                    alert_channel: null,
                    admin_dm: true,
                    webhook_url: null
                },
                whitelist: {
                    users: [],
                    roles: []
                }
            };

            const finalConfig = { ...defaultConfig, ...config };

            // Store the integration as active
            this.activeGuilds.set(guildId, {
                config: finalConfig,
                installedBy,
                installedAt: new Date(),
                status: 'active'
            });

            console.log(`[Pedo Integration Bridge] Enabled for guild ${guildId}`);

            return {
                success: true,
                message: 'Pedo Protection Integration successfully installed and configured'
            };
        } catch (error) {
            console.error('[Pedo Integration Bridge] Installation failed:', error);
            throw new Error(`Failed to install integration: ${error.message}`);
        }
    }

    /**
     * Handle integration uninstallation
     */
    async uninstall(guildId) {
        try {
            // Disable in the integration settings database
            await disablePedoIntegration(guildId);
            
            // Remove from active guilds
            this.activeGuilds.delete(guildId);

            console.log(`[Pedo Integration Bridge] Disabled for guild ${guildId}`);

            return {
                success: true,
                message: 'Pedo Protection Integration successfully uninstalled'
            };
        } catch (error) {
            console.error('[Pedo Integration Bridge] Uninstallation failed:', error);
            throw new Error(`Failed to uninstall integration: ${error.message}`);
        }
    }

    /**
     * Update configuration for a guild
     */
    async updateConfig(guildId, newConfig) {
        try {
            const guildData = this.activeGuilds.get(guildId);
            if (!guildData) {
                throw new Error('Integration not installed for this guild');
            }

            // Merge new configuration
            guildData.config = { ...guildData.config, ...newConfig };
            this.activeGuilds.set(guildId, guildData);

            return {
                success: true,
                config: guildData.config
            };
        } catch (error) {
            console.error('[Pedo Integration Bridge] Config update failed:', error);
            throw new Error(`Failed to update configuration: ${error.message}`);
        }
    }

    /**
     * Get integration status for a guild
     */
    async getStatus(guildId) {
        try {
            const isEnabled = await checkMercyIntegration(guildId);
            const guildData = this.activeGuilds.get(guildId);

            return {
                enabled: isEnabled,
                status: isEnabled ? 'active' : 'inactive',
                config: guildData?.config || null,
                installedAt: guildData?.installedAt || null,
                installedBy: guildData?.installedBy || null
            };
        } catch (error) {
            console.error('[Pedo Integration Bridge] Status check failed:', error);
            return {
                enabled: false,
                status: 'error',
                error: error.message
            };
        }
    }

    /**
     * Handle configuration commands from Discord
     */
    async handleConfigurationCommand(interaction, action, parameters = {}) {
        const guildId = interaction.guild.id;
        
        try {
            switch (action) {
                case 'set_alert_channel':
                    return await this.setAlertChannel(guildId, parameters.channelId);
                
                case 'update_thresholds':
                    return await this.updateThresholds(guildId, parameters);
                
                case 'manage_whitelist':
                    return await this.manageWhitelist(guildId, parameters);
                
                case 'toggle_monitoring':
                    return await this.toggleMonitoring(guildId, parameters.enabled);
                
                case 'get_settings':
                    return await this.getSettings(guildId);
                
                default:
                    throw new Error(`Unknown configuration action: ${action}`);
            }
        } catch (error) {
            console.error('[Pedo Integration Bridge] Command failed:', error);
            throw error;
        }
    }

    /**
     * Set alert channel for notifications
     */
    async setAlertChannel(guildId, channelId) {
        const config = await this.updateConfig(guildId, {
            notifications: {
                ...this.activeGuilds.get(guildId)?.config?.notifications || {},
                alert_channel: channelId
            }
        });

        return {
            success: true,
            message: `Alert channel set to <#${channelId}>`,
            config: config.config
        };
    }

    /**
     * Update confidence thresholds
     */
    async updateThresholds(guildId, { confidenceThreshold, autoBanThreshold }) {
        const currentConfig = this.activeGuilds.get(guildId)?.config?.monitoring || {};
        
        const config = await this.updateConfig(guildId, {
            monitoring: {
                ...currentConfig,
                confidence_threshold: confidenceThreshold ?? currentConfig.confidence_threshold,
                auto_ban_threshold: autoBanThreshold ?? currentConfig.auto_ban_threshold
            }
        });

        return {
            success: true,
            message: 'Detection thresholds updated successfully',
            config: config.config
        };
    }

    /**
     * Manage whitelist (add/remove users or roles)
     */
    async manageWhitelist(guildId, { action, type, targetId }) {
        const guildData = this.activeGuilds.get(guildId);
        if (!guildData) {
            throw new Error('Integration not installed');
        }

        const whitelist = guildData.config.whitelist || { users: [], roles: [] };
        const list = whitelist[type] || [];

        if (action === 'add' && !list.includes(targetId)) {
            list.push(targetId);
        } else if (action === 'remove') {
            const index = list.indexOf(targetId);
            if (index > -1) list.splice(index, 1);
        }

        whitelist[type] = list;
        await this.updateConfig(guildId, { whitelist });

        return {
            success: true,
            message: `${type.slice(0, -1)} ${action === 'add' ? 'added to' : 'removed from'} whitelist`,
            whitelist
        };
    }

    /**
     * Toggle monitoring on/off
     */
    async toggleMonitoring(guildId, enabled) {
        const config = await this.updateConfig(guildId, {
            monitoring: {
                ...this.activeGuilds.get(guildId)?.config?.monitoring || {},
                enabled
            }
        });

        return {
            success: true,
            message: `Monitoring ${enabled ? 'enabled' : 'disabled'}`,
            config: config.config
        };
    }

    /**
     * Get current settings as Discord embed
     */
    async getSettings(guildId) {
        const guildData = this.activeGuilds.get(guildId);
        if (!guildData) {
            throw new Error('Integration not installed');
        }

        const config = guildData.config;
        const embed = new EmbedBuilder()
            .setColor(config.monitoring.enabled ? '#00ff00' : '#ff9900')
            .setTitle('🛡️ Pedo Protection Integration Settings')
            .setDescription(`Status: ${config.monitoring.enabled ? '✅ Active' : '⏸️ Disabled'}`)
            .addFields(
                {
                    name: '📊 Detection Thresholds',
                    value: `• Flag Threshold: ${(config.monitoring.confidence_threshold * 100).toFixed(0)}%\n` +
                           `• Auto-Ban Threshold: ${(config.monitoring.auto_ban_threshold * 100).toFixed(0)}%\n` +
                           `• History Scan: ${config.monitoring.scan_history_days} days`,
                    inline: true
                },
                {
                    name: '🔔 Notifications',
                    value: `• Alert Channel: ${config.notifications.alert_channel ? `<#${config.notifications.alert_channel}>` : 'Not set'}\n` +
                           `• Admin DMs: ${config.notifications.admin_dm ? 'Enabled' : 'Disabled'}\n` +
                           `• Webhook: ${config.notifications.webhook_url ? 'Configured' : 'Not set'}`,
                    inline: true
                },
                {
                    name: '📋 Whitelist',
                    value: `• Whitelisted Users: ${config.whitelist.users.length}\n` +
                           `• Whitelisted Roles: ${config.whitelist.roles.length}`,
                    inline: true
                }
            )
            .addFields({
                name: '📅 Installation Info',
                value: `• Installed: <t:${Math.floor(guildData.installedAt.getTime() / 1000)}:R>\n` +
                       `• Installed By: <@${guildData.installedBy}>`,
                inline: false
            })
            .setFooter({ text: 'Use integration configuration commands to modify settings' })
            .setTimestamp();

        return {
            success: true,
            embed
        };
    }

    /**
     * Check if a user is whitelisted
     */
    isUserWhitelisted(guildId, userId, userRoles = []) {
        const guildData = this.activeGuilds.get(guildId);
        if (!guildData) return false;

        const whitelist = guildData.config.whitelist;
        
        // Check user whitelist
        if (whitelist.users.includes(userId)) return true;
        
        // Check role whitelist
        return whitelist.roles.some(roleId => userRoles.includes(roleId));
    }

    /**
     * Get configuration for a guild (used by pedo-bot)
     */
    getGuildConfig(guildId) {
        return this.activeGuilds.get(guildId)?.config || null;
    }

    /**
     * Initialize the bridge
     */
    async initialize() {
        console.log('[Pedo Integration Bridge] Initialized successfully');
    }
}

// Export singleton instance
export default new PedoIntegrationBridge();