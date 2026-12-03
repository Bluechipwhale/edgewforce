CREATE TABLE IF NOT EXISTS sales_route_plans (
 id VARCHAR(200) PRIMARY KEY, company_id INT NOT NULL, agent_id VARCHAR(100) NOT NULL,
 week_start DATE NOT NULL, days JSON NOT NULL, revision INT NOT NULL DEFAULT 1,
 updated_by VARCHAR(100) NOT NULL, updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 UNIQUE KEY uq_agent_week(company_id,agent_id,week_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
