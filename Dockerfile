FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server.js khoi-phuc.js cau-hinh.json ./
COPY public ./public
# Dữ liệu và bản sao lưu nằm ngoài container (xem docker-compose.yml)
ENV PORT=3000 DATA_DIR=/app/data BACKUP_DIR=/app/sao-luu TRUST_PROXY=1 TZ=Asia/Ho_Chi_Minh
RUN mkdir -p /app/data /app/sao-luu
EXPOSE 3000
# Sửa quyền thư mục dữ liệu rồi chạy bằng tài khoản thường (không chạy bằng root)
CMD ["sh", "-c", "chown -R node:node /app/data /app/sao-luu && exec setpriv --reuid=node --regid=node --init-groups node --no-warnings server.js"]
