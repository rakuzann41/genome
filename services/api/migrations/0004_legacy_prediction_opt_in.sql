-- Do not spend model quota on the entire backlog created before integration.
UPDATE jobs SET science_status='failed', science_error='Для ранее созданного задания запустите предсказания кнопкой «Повторить анализ».'
WHERE science_status='pending' AND created_at < (SELECT installed_on FROM _sqlx_migrations WHERE version=3);
