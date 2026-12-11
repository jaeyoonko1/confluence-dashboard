from config import SPACE
from rest import Rest


def main():
    api = Rest()
    response = api.request("space/" + SPACE)
    if response.status == 404:
        api.request("space", method="POST", payload={"key": SPACE, "name": "MI 로컬 테스트"}).data()
        print(f"{SPACE} 공간 생성")
    else:
        response.data()
        print(f"{SPACE} 공간 확인")
    print("README의 설치 후 설정에서 보기 전용 사용자, HTML 매크로, SMTP를 설정하세요.")


if __name__ == "__main__":
    main()

