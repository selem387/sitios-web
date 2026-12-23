FROM nginx:1.27-alpine
RUN rm -rf /usr/share/nginx/html/*
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY cafe-luna /usr/share/nginx/html/cafe-luna
RUN nginx -t
EXPOSE 80
